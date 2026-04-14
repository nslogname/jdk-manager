use crate::{cache, download, shim, source, store, types::*};
use chrono::Utc;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn jdkm_dir() -> PathBuf {
    dirs::home_dir().unwrap().join(".jdkm")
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
    store::list_installed(&jdkm_dir()).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn install_jdk(app: AppHandle, version: JdkVersion) -> Result<(), String> {
    let dir = jdkm_dir();
    let dest = store::jdk_path(&dir, &version.version);
    if dest.exists() {
        return Err(format!("JDK {} is already installed", version.version));
    }
    download::download_and_extract(
        &app,
        &version.version,
        &version.download_url,
        version.checksum.as_deref(),
        &dest,
    )
    .await
    .map_err(|e| e.to_string())?;
    let meta = VersionMeta {
        version: version.version.clone(),
        source: version.source,
        installed_at: Utc::now().to_rfc3339(),
    };
    std::fs::write(dest.join("meta.json"), serde_json::to_string(&meta).unwrap())
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn uninstall_jdk(version: String) -> Result<(), String> {
    let dir = jdkm_dir();
    if let Ok(Some(global)) = store::get_global_version(&dir) {
        if global == version {
            return Err(
                "Cannot uninstall the currently active global JDK. Switch to another version first."
                    .to_string(),
            );
        }
    }
    let jdk_path = store::jdk_path(&dir, &version);
    if !jdk_path.exists() {
        return Err(format!("JDK {} is not installed", version));
    }
    std::fs::remove_dir_all(&jdk_path).map_err(|e| e.to_string())?;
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
    let shim_src = app
        .path()
        .resource_dir()
        .ok()
        .map(|d| d.join("jdkm-shim"))
        .filter(|p| p.exists())
        .or_else(|| {
            std::env::current_exe()
                .ok()
                .and_then(|e| e.parent().map(|d| d.join("jdkm-shim")))
        })
        .ok_or_else(|| "jdkm-shim binary not found".to_string())?;
    shim::install_shim(&dir, &shim_src).map_err(|e| e.to_string())
}
