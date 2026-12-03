use crate::{projects, types::ProjectEntry};
use std::path::PathBuf;
use tauri::AppHandle;

fn jdkm_dir() -> PathBuf {
    dirs::home_dir().unwrap().join(".jdkm")
}

#[tauri::command]
pub async fn list_projects() -> Result<Vec<ProjectEntry>, String> {
    projects::read_projects(&jdkm_dir())
        .map(|f| f.projects)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_project(app: AppHandle, path: String) -> Result<(), String> {
    if !std::path::Path::new(&path).is_dir() {
        return Err(format!("Path does not exist or is not a directory: {path}"));
    }
    let jdkm = jdkm_dir();
    let mut file = projects::read_projects(&jdkm).map_err(|e| e.to_string())?;
    if file.projects.iter().any(|p| p.path == path) {
        return Err(format!("Project already registered: {path}"));
    }
    file.projects.push(ProjectEntry { path, jdk_version: None, jdk_source: None });
    projects::write_projects(&jdkm, &file).map_err(|e| e.to_string())?;
    crate::rebuild_tray(&app);
    Ok(())
}

#[tauri::command]
pub async fn remove_project(app: AppHandle, path: String) -> Result<(), String> {
    let jdkm = jdkm_dir();
    let mut file = projects::read_projects(&jdkm).map_err(|e| e.to_string())?;
    let before = file.projects.len();
    file.projects.retain(|p| p.path != path);
    if file.projects.len() == before {
        return Err(format!("Project not found: {path}"));
    }
    projects::write_projects(&jdkm, &file).map_err(|e| e.to_string())?;
    crate::rebuild_tray(&app);
    Ok(())
}

#[tauri::command]
pub async fn set_project_jdk(
    app: AppHandle,
    path: String,
    version: Option<String>,
    source: Option<String>,
) -> Result<(), String> {
    let jdkm = jdkm_dir();
    let mut file = projects::read_projects(&jdkm).map_err(|e| e.to_string())?;
    let entry = file
        .projects
        .iter_mut()
        .find(|p| p.path == path)
        .ok_or_else(|| format!("Project not found: {path}"))?;

    // Write / remove the .jdkrc file so the shim can pick it up at runtime.
    // Format: "version:source" when source is known, plain "version" otherwise.
    let rc_path = std::path::Path::new(&path).join(".jdkrc");
    match (&version, &source) {
        (Some(v), Some(s)) => std::fs::write(&rc_path, format!("{v}:{s}")).map_err(|e| e.to_string())?,
        (Some(v), None) => std::fs::write(&rc_path, v).map_err(|e| e.to_string())?,
        (None, _) => {
            let _ = std::fs::remove_file(&rc_path);
        }
    }

    entry.jdk_version = version;
    entry.jdk_source = source;
    projects::write_projects(&jdkm, &file).map_err(|e| e.to_string())?;
    crate::rebuild_tray(&app);
    Ok(())
}
