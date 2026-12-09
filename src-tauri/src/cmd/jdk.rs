use crate::{cache, download, projects, shim, source, store, types::*};
use chrono::Utc;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager};

// ── IDE discovery helpers ────────────────────────────────────────────────────

/// On macOS, IDEA and other tools scan ~/Library/Java/JavaVirtualMachines/.
/// Create a symlink there so installed JDKs are auto-discovered.
#[cfg(target_os = "macos")]
fn register_with_ide(version: &str, source: &JdkSource, jdk_path: &Path) {
    let Some(home) = dirs::home_dir() else { return };
    let scan_dir = home.join("Library/Java/JavaVirtualMachines");
    let _ = std::fs::create_dir_all(&scan_dir);
    let base = version.split('+').next().unwrap_or(version);
    let source_tag = match source {
        JdkSource::Openjdk => "temurin",
        JdkSource::Corretto => "corretto",
        JdkSource::Zulu => "zulu",
        JdkSource::Liberica => "liberica",
        JdkSource::Semeru => "semeru",
        JdkSource::Microsoft => "microsoft",
    };
    let link = scan_dir.join(format!("jdkm-{source_tag}-{base}"));
    if !link.exists() {
        let _ = std::os::unix::fs::symlink(jdk_path, &link);
    }
}

#[cfg(not(target_os = "macos"))]
fn register_with_ide(_version: &str, _source: &JdkSource, _jdk_path: &Path) {}

/// Remove the symlink created by `register_with_ide`.
#[cfg(target_os = "macos")]
fn unregister_from_ide(version: &str) {
    let Some(home) = dirs::home_dir() else { return };
    let scan_dir = home.join("Library/Java/JavaVirtualMachines");
    let base = version.split('+').next().unwrap_or(version);
    let suffix = format!("-{base}");
    if let Ok(entries) = std::fs::read_dir(&scan_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let name_str = name.to_string_lossy();
            // Only remove symlinks we created (prefixed with "jdkm-")
            if name_str.starts_with("jdkm-")
                && name_str.ends_with(&suffix)
                && entry.path().is_symlink()
            {
                let _ = std::fs::remove_file(entry.path());
            }
        }
    }
}

#[cfg(not(target_os = "macos"))]
fn unregister_from_ide(_version: &str) {}

pub struct CancelRegistry(pub Mutex<HashMap<String, Arc<AtomicBool>>>);

impl Default for CancelRegistry {
    fn default() -> Self {
        Self(Mutex::new(HashMap::new()))
    }
}

fn jdkm_dir() -> PathBuf {
    dirs::home_dir().unwrap().join(".jdkm")
}

fn effective_store_dir() -> PathBuf {
    let base = jdkm_dir();
    if let Ok(config) = crate::config::read_config(&base) {
        if let Some(dir) = config.install_dir {
            return PathBuf::from(dir);
        }
    }
    base.join("store")
}

/// Called at startup: ensure every already-installed JDK has an IDE symlink.
pub fn sync_ide_links() {
    let store_dir = effective_store_dir();
    let Ok(installed) = store::list_installed_at(&store_dir) else { return };
    for jdk in installed {
        let jdk_path = store::jdk_path_at(&store_dir, &jdk.version);
        register_with_ide(&jdk.version, &jdk.source, &jdk_path);
    }
}

#[tauri::command]
pub async fn get_install_dir() -> Option<String> {
    crate::config::read_config(&jdkm_dir())
        .ok()
        .and_then(|c| c.install_dir)
}

#[tauri::command]
pub async fn set_install_dir(dir: Option<String>) -> Result<(), String> {
    let jdkm = jdkm_dir();
    let mut config = crate::config::read_config(&jdkm).map_err(|e| e.to_string())?;
    config.install_dir = dir;
    crate::config::write_config(&jdkm, &config).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_versions(source: JdkSource) -> Result<Vec<JdkVersion>, String> {
    let dir = jdkm_dir();
    if let Ok(Some(cached)) = cache::read_cache(&dir, &source) {
        return Ok(cached.versions);
    }
    fetch_and_cache(source).await
}

#[tauri::command]
pub async fn refresh_versions(source: JdkSource) -> Result<Vec<JdkVersion>, String> {
    fetch_and_cache(source).await
}

async fn fetch_and_cache(source: JdkSource) -> Result<Vec<JdkVersion>, String> {
    let dir = jdkm_dir();
    let versions = source::fetch_versions(&source)
        .await
        .map_err(|e| e.to_string())?;
    let cache_file = CacheFile {
        fetched_at: Utc::now().to_rfc3339(),
        versions: versions.clone(),
    };
    let _ = cache::write_cache(&dir, &source, &cache_file);
    Ok(versions)
}

#[tauri::command]
pub async fn list_installed() -> Result<Vec<InstalledJdk>, String> {
    store::list_installed_at(&effective_store_dir()).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn install_jdk(
    app: AppHandle,
    version: JdkVersion,
    registry: tauri::State<'_, CancelRegistry>,
) -> Result<(), String> {
    let dest = store::jdk_path_at(&effective_store_dir(), &version.version);
    if dest.exists() {
        return Err(format!("JDK {} is already installed", version.version));
    }
    let cancel = Arc::new(AtomicBool::new(false));
    registry
        .0
        .lock()
        .unwrap()
        .insert(version.version.clone(), Arc::clone(&cancel));
    let result = download::download_and_extract(
        &app,
        &version.version,
        &version.download_url,
        version.checksum.as_deref(),
        &dest,
        cancel,
    )
    .await;
    registry.0.lock().unwrap().remove(&version.version);
    result.map_err(|e| e.to_string())?;
    let meta = VersionMeta {
        version: version.version.clone(),
        source: version.source.clone(),
        installed_at: Utc::now().to_rfc3339(),
    };
    std::fs::write(dest.join("meta.json"), serde_json::to_string(&meta).unwrap())
        .map_err(|e| e.to_string())?;
    register_with_ide(&version.version, &version.source, &dest);
    Ok(())
}

#[tauri::command]
pub async fn cancel_install(
    version: String,
    registry: tauri::State<'_, CancelRegistry>,
) -> Result<(), String> {
    if let Some(flag) = registry.0.lock().unwrap().get(&version) {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
pub async fn uninstall_jdk(app: AppHandle, version: String) -> Result<(), String> {
    let dir = jdkm_dir();
    let store_dir = effective_store_dir();
    // If this version is the current global, clear it before uninstalling
    if let Ok(Some(global)) = store::get_global_version(&dir) {
        if global == version {
            let _ = std::fs::remove_file(dir.join("default"));
        }
    }
    let jdk_path = store::jdk_path_at(&store_dir, &version);
    if !jdk_path.exists() {
        return Err(format!("JDK {} is not installed", version));
    }
    unregister_from_ide(&version);
    std::fs::remove_dir_all(&jdk_path).map_err(|e| e.to_string())?;

    // Clear project references to the uninstalled version
    if let Ok(mut pf) = projects::read_projects(&dir) {
        let mut changed = false;
        for proj in &mut pf.projects {
            if proj.jdk_version.as_deref() == Some(version.as_str()) {
                proj.jdk_version = None;
                proj.jdk_source = None;
                let jdkrc = std::path::Path::new(&proj.path).join(".jdkrc");
                let _ = std::fs::remove_file(&jdkrc);
                changed = true;
            }
        }
        if changed {
            let _ = projects::write_projects(&dir, &pf);
        }
    }

    let app2 = app.clone();
    let _ = app.run_on_main_thread(move || crate::rebuild_tray(&app2));
    Ok(())
}

#[tauri::command]
pub async fn get_shim_status() -> bool {
    shim::is_shim_installed(&jdkm_dir())
}

#[tauri::command]
pub async fn get_shim_in_path() -> bool {
    shim::is_bin_in_path(&jdkm_dir())
}

#[tauri::command]
pub async fn get_path_export_line() -> String {
    shim::path_export_line(&jdkm_dir())
}

#[tauri::command]
pub async fn install_shim_files(app: AppHandle) -> Result<(), String> {
    let dir = jdkm_dir();
    // Try resource_dir (bundled app) first, fall back to same dir as executable (dev mode).
    let shim_name = format!("jdkm-shim{}", std::env::consts::EXE_SUFFIX);
    let shim_src = app
        .path()
        .resource_dir()
        .ok()
        .map(|d| d.join(&shim_name))
        .filter(|p| p.exists())
        .or_else(|| {
            std::env::current_exe()
                .ok()
                .and_then(|e| e.parent().map(|d| d.join(&shim_name)))
        })
        .ok_or_else(|| "jdkm-shim binary not found".to_string())?;
    shim::install_shim(&dir, &shim_src).map_err(|e| e.to_string())?;
    shim::add_bin_to_path(&dir)
        .map_err(|e| format!("shim installed, but adding it to PATH failed: {e:#}"))
}

#[tauri::command]
pub async fn sync_tray_menu(app: tauri::AppHandle) {
    let app2 = app.clone();
    let _ = app.run_on_main_thread(move || crate::rebuild_tray(&app2));
}

#[tauri::command]
pub async fn get_close_behavior() -> String {
    crate::config::read_config(&jdkm_dir())
        .ok()
        .and_then(|c| c.close_behavior)
        .unwrap_or_else(|| "quit".to_string())
}

#[tauri::command]
pub async fn set_close_behavior(behavior: String) -> Result<(), String> {
    let jdkm = jdkm_dir();
    let mut config = crate::config::read_config(&jdkm).map_err(|e| e.to_string())?;
    config.close_behavior = if behavior == "quit" { None } else { Some(behavior) };
    crate::config::write_config(&jdkm, &config).map_err(|e| e.to_string())
}
