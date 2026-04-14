use crate::store;
use std::path::PathBuf;

fn jdkm_dir() -> PathBuf {
    dirs::home_dir().unwrap().join(".jdkm")
}

#[tauri::command]
pub async fn get_global() -> Option<String> {
    store::get_global_version(&jdkm_dir()).unwrap_or(None)
}

#[tauri::command]
pub async fn set_global(version: String) -> Result<(), String> {
    store::set_global_version(&jdkm_dir(), &version).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_project(dir: String, version: String) -> Result<(), String> {
    let rc_path = std::path::Path::new(&dir).join(".jdkrc");
    std::fs::write(rc_path, &version).map_err(|e| e.to_string())
}
