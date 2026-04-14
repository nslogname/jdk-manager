pub mod cache;
pub mod cmd;
pub mod config;
pub mod download;
pub mod shim;
pub mod source;
pub mod store;
pub mod types;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            cmd::jdk::list_versions,
            cmd::jdk::refresh_versions,
            cmd::jdk::list_installed,
            cmd::jdk::install_jdk,
            cmd::jdk::uninstall_jdk,
            cmd::jdk::get_shim_status,
            cmd::jdk::get_shim_in_path,
            cmd::jdk::get_path_export_line,
            cmd::jdk::install_shim_files,
            cmd::switch::get_global,
            cmd::switch::set_global,
            cmd::switch::set_project,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
