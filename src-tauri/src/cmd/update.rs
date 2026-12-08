use crate::update::{self, UpdateInfo};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    update::check(&current).await.map_err(|e| format!("{e:#}"))
}

#[tauri::command]
pub fn open_release_page(app: AppHandle) -> Result<(), String> {
    app.opener()
        .open_url(update::LATEST_RELEASE_PAGE, None::<&str>)
        .map_err(|e| e.to_string())
}
