use tauri::Manager;

#[cfg(target_os = "macos")]
#[allow(unexpected_cfgs)]
fn macos_set_dock_visible(visible: bool) {
    use objc::{class, msg_send, sel, sel_impl};
    // NSApplicationActivationPolicyRegular = 0, Accessory (no Dock icon) = 1
    let policy: i64 = if visible { 0 } else { 1 };
    unsafe {
        let app: *mut objc::runtime::Object =
            msg_send![class!(NSApplication), sharedApplication];
        let _: () = msg_send![app, setActivationPolicy: policy];

        // After switching back to Regular, macOS forgets the icon (no app bundle
        // in dev mode). Restore it explicitly via setApplicationIconImage.
        if visible {
            let icon_bytes = include_bytes!("../icons/128x128.png");
            let ns_data: *mut objc::runtime::Object = msg_send![
                class!(NSData),
                dataWithBytes: icon_bytes.as_ptr() as *const std::ffi::c_void
                length: icon_bytes.len()
            ];
            let ns_image: *mut objc::runtime::Object =
                msg_send![class!(NSImage), alloc];
            let ns_image: *mut objc::runtime::Object =
                msg_send![ns_image, initWithData: ns_data];
            let _: () = msg_send![app, setApplicationIconImage: ns_image];
            let _: () = msg_send![ns_image, release];
        }
    }
}

pub mod cache;
pub mod cmd;
pub mod config;
pub mod download;
pub mod projects;
pub mod shim;
pub mod source;
pub mod store;
pub mod types;
pub mod update;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must be registered first. A second launch focuses the existing window
        // instead — the only way back when the window is hidden to a tray that
        // the desktop doesn't show (e.g. GNOME without an AppIndicator extension).
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            cmd::jdk::sync_ide_links();
            setup_tray(app)?;
            setup_close_handler(app);
            rebuild_tray(app.handle());
            Ok(())
        })
        .manage(cmd::jdk::CancelRegistry::default())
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
            cmd::jdk::get_install_dir,
            cmd::jdk::set_install_dir,
            cmd::jdk::get_close_behavior,
            cmd::jdk::set_close_behavior,
            cmd::jdk::sync_tray_menu,
            cmd::jdk::cancel_install,
            cmd::switch::get_global,
            cmd::switch::set_global,
            cmd::switch::set_project,
            cmd::projects::list_projects,
            cmd::projects::add_project,
            cmd::projects::remove_project,
            cmd::projects::set_project_jdk,
            cmd::update::check_update,
            cmd::update::open_release_page,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn setup_tray(app: &mut tauri::App) -> anyhow::Result<()> {
    use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem};
    use tauri::tray::TrayIconBuilder;

    // Minimal placeholder; populated by rebuild_tray() called right after setup
    let show_i = MenuItemBuilder::with_id("show", "显示窗口").build(app)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_i = PredefinedMenuItem::quit(app, Some("退出 JDK Manager"))?;
    let menu = MenuBuilder::new(app).items(&[&show_i, &sep, &quit_i]).build()?;

    // Monochrome template icon for macOS menu bar (black J on transparent bg).
    // icon_as_template(true) tells macOS to auto-tint for dark / light menu bar.
    // Windows / Linux have no template tinting, so a black icon would vanish on
    // dark panels — use the colored app icon there.
    #[cfg(target_os = "macos")]
    let tray_bytes: &[u8] = include_bytes!("../icons/tray-icon.png");
    #[cfg(not(target_os = "macos"))]
    let tray_bytes: &[u8] = include_bytes!("../icons/32x32.png");
    let tray_icon = tauri::image::Image::from_bytes(tray_bytes).expect("tray icon not found");

    let builder = TrayIconBuilder::with_id("main-tray")
        .icon(tray_icon)
        .icon_as_template(true)
        .tooltip("JDK Manager");
    // Windows convention: left click opens the window, right click shows the menu.
    // (Linux emits no click events; macOS keeps the menu on click like other menu bar apps.)
    #[cfg(windows)]
    let builder = builder
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });
    builder
        .menu(&menu)
        .on_menu_event(|app, event| {
            let id = event.id.as_ref();
            match id {
                "quit" => app.exit(0),
                "show" => show_main_window(app),
                // sg-{version} — set global JDK
                _ if id.starts_with("sg-") => {
                    let version = id["sg-".len()..].to_string();
                    let app_h = app.clone();
                    tauri::async_runtime::spawn(async move {
                        let jdkm = dirs::home_dir().unwrap().join(".jdkm");
                        if crate::store::set_global_version(&jdkm, &version).is_ok() {
                            let app2 = app_h.clone();
                            let _ = app_h.run_on_main_thread(move || rebuild_tray(&app2));
                        }
                    });
                }
                // sp|{path}|{version}:{source} — set project-level JDK
                _ if id.starts_with("sp|") => {
                    let rest = &id["sp|".len()..];
                    // rfind('|') splits path from "version:source"
                    if let Some(sep_pos) = rest.rfind('|') {
                        let path = rest[..sep_pos].to_string();
                        let ver_src = &rest[sep_pos + 1..];
                        // Split "version:source" — version strings use '+', not ':'
                        let (version, source) = match ver_src.split_once(':') {
                            Some((v, s)) => (v.to_string(), Some(s.to_string())),
                            None => (ver_src.to_string(), None),
                        };
                        let app_h = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let jdkm = dirs::home_dir().unwrap().join(".jdkm");
                            let rc_path = std::path::Path::new(&path).join(".jdkrc");
                            let rc_content = match &source {
                                Some(s) => format!("{version}:{s}"),
                                None => version.clone(),
                            };
                            let _ = std::fs::write(&rc_path, &rc_content);
                            if let Ok(mut file) = crate::projects::read_projects(&jdkm) {
                                if let Some(entry) =
                                    file.projects.iter_mut().find(|p| p.path == path)
                                {
                                    entry.jdk_version = Some(version);
                                    entry.jdk_source = source;
                                    let _ = crate::projects::write_projects(&jdkm, &file);
                                }
                            }
                            let app2 = app_h.clone();
                            let _ = app_h.run_on_main_thread(move || rebuild_tray(&app2));
                        });
                    }
                }
                _ => {}
            }
        })
        .build(app)?;

    Ok(())
}

/// Show, unminimize and focus the main window (restoring the Dock icon on macOS).
fn show_main_window(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        #[cfg(target_os = "macos")]
        macos_set_dock_visible(true);
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

/// Strip build-number suffix for display (e.g. "8.0.472+8" → "8.0.472").
fn trim_ver(version: &str) -> &str {
    version.split('+').next().unwrap_or(version)
}

fn source_name(source: &types::JdkSource) -> &'static str {
    use types::JdkSource::*;
    match source {
        Openjdk => "Eclipse Temurin",
        Corretto => "Amazon Corretto",
        Zulu => "Azul Zulu",
        Liberica => "BellSoft Liberica",
        Semeru => "IBM Semeru",
        Microsoft => "Microsoft OpenJDK",
    }
}

/// Lowercase source identifier that matches the serde serialization in meta.json.
fn source_tag(source: &types::JdkSource) -> &'static str {
    use types::JdkSource::*;
    match source {
        Openjdk => "openjdk",
        Corretto => "corretto",
        Zulu => "zulu",
        Liberica => "liberica",
        Semeru => "semeru",
        Microsoft => "microsoft",
    }
}

/// Rebuilds the tray menu from current on-disk state.
/// Call after any install/uninstall/set-global/set-project change.
pub fn rebuild_tray(app: &tauri::AppHandle) {
    let jdkm = match dirs::home_dir() {
        Some(h) => h.join(".jdkm"),
        None => return,
    };

    let cfg = config::read_config(&jdkm).unwrap_or_default();
    let store_dir = cfg
        .install_dir
        .as_deref()
        .map(std::path::Path::new)
        .map(std::path::Path::to_path_buf)
        .unwrap_or_else(|| jdkm.join("store"));

    let installed = store::list_installed_at(&store_dir).unwrap_or_default();
    let global = store::get_global_version(&jdkm).ok().flatten();
    let project_list = projects::read_projects(&jdkm)
        .map(|f| f.projects)
        .unwrap_or_default();

    let Ok(menu) = build_jdk_tray_menu(app, &installed, global.as_deref(), &project_list) else {
        return;
    };

    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_menu(Some(menu));
    }
}

fn build_jdk_tray_menu(
    app: &tauri::AppHandle,
    installed: &[types::InstalledJdk],
    global: Option<&str>,
    project_list: &[types::ProjectEntry],
) -> anyhow::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::*;

    // ── Title ──────────────────────────────────────────────────────────────
    let title_i = MenuItemBuilder::new("JDK Manager").enabled(false).build(app)?;
    let sep1 = PredefinedMenuItem::separator(app)?;

    // ── Global submenu ─────────────────────────────────────────────────────
    // Title shows current version so the user sees it without opening the sub
    let global_title = global
        .and_then(|v| installed.iter().find(|j| j.version == v))
        .map(|j| format!("Global  ·  {} ({})", trim_ver(&j.version), source_name(&j.source)))
        .unwrap_or_else(|| "Global (default)".to_string());

    let global_jdk_items: Vec<CheckMenuItem<tauri::Wry>> = installed
        .iter()
        .map(|jdk| {
            let label = format!("{} · {}", trim_ver(&jdk.version), source_name(&jdk.source));
            CheckMenuItemBuilder::with_id(format!("sg-{}", jdk.version), &label)
                .checked(global == Some(jdk.version.as_str()))
                .build(app)
        })
        .collect::<Result<Vec<_>, _>>()?;

    let no_jdk_i = MenuItemBuilder::new("无已安装的 JDK").enabled(false).build(app)?;
    let global_sub = {
        let mut b = SubmenuBuilder::new(app, &global_title);
        if installed.is_empty() {
            b = b.item(&no_jdk_i);
        } else {
            for item in &global_jdk_items {
                b = b.item(item);
            }
        }
        b.build()?
    };

    // ── Project submenus (only those with a JDK version assigned) ──────────
    // Each project gets a submenu: info header + separator + switchable JDK list
    let projects_with_jdk: Vec<&types::ProjectEntry> = project_list
        .iter()
        .filter(|p| p.jdk_version.is_some())
        .collect();

    // Build project submenus and keep all intermediate items alive in this scope
    struct ProjItems<R: tauri::Runtime> {
        sub: Submenu<R>,
    }

    let proj_items: Vec<ProjItems<tauri::Wry>> = projects_with_jdk
        .iter()
        .map(|project| -> anyhow::Result<ProjItems<tauri::Wry>> {
            let dir_name = std::path::Path::new(&project.path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(&project.path)
                .to_string();

            let cur_ver = project.jdk_version.as_deref().unwrap_or("");
            let cur_src = installed
                .iter()
                .find(|j| j.version == cur_ver)
                .map(|j| source_name(&j.source))
                .unwrap_or("unknown");

            let info_i = MenuItemBuilder::new(format!("当前：{}  ({cur_src})", trim_ver(cur_ver)))
                .enabled(false)
                .build(app)?;
            let sep_i = PredefinedMenuItem::separator(app)?;

            let jdk_items: Vec<CheckMenuItem<tauri::Wry>> = installed
                .iter()
                .map(|jdk| {
                    let label = format!("{} · {}", trim_ver(&jdk.version), source_name(&jdk.source));
                    let src_tag = source_tag(&jdk.source);
                    let id = format!("sp|{}|{}:{}", project.path, jdk.version, src_tag);
                    let is_checked = project.jdk_version.as_deref() == Some(jdk.version.as_str())
                        && project.jdk_source.as_deref() == Some(src_tag);
                    CheckMenuItemBuilder::with_id(&id, &label)
                        .checked(is_checked)
                        .build(app)
                })
                .collect::<Result<Vec<_>, _>>()?;

            let proj_title = if cur_ver.is_empty() {
                dir_name.clone()
            } else {
                format!("{}  ·  {} ({})", dir_name, trim_ver(cur_ver), cur_src)
            };

            let mut b = SubmenuBuilder::new(app, &proj_title)
                .item(&info_i)
                .item(&sep_i);
            for item in &jdk_items {
                b = b.item(item);
            }
            Ok(ProjItems { sub: b.build()? })
        })
        .collect::<anyhow::Result<Vec<_>>>()?;

    // ── Bottom items ────────────────────────────────────────────────────────
    let proj_sep = PredefinedMenuItem::separator(app)?;
    let sep_bottom = PredefinedMenuItem::separator(app)?;
    let show_i = MenuItemBuilder::with_id("show", "显示窗口").build(app)?;
    let sep_quit = PredefinedMenuItem::separator(app)?;
    let quit_i = PredefinedMenuItem::quit(app, Some("退出 JDK Manager"))?;

    // ── Assemble ────────────────────────────────────────────────────────────
    let mut builder = MenuBuilder::new(app)
        .item(&title_i)
        .item(&sep1)
        .item(&global_sub);

    if !proj_items.is_empty() {
        builder = builder.item(&proj_sep);
        for pm in &proj_items {
            builder = builder.item(&pm.sub);
        }
    }

    builder = builder
        .item(&sep_bottom)
        .item(&show_i)
        .item(&sep_quit)
        .item(&quit_i);

    Ok(builder.build()?)
}

fn setup_close_handler(app: &mut tauri::App) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let win_clone = win.clone();
    win.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            let jdkm_dir = dirs::home_dir()
                .map(|h| h.join(".jdkm"))
                .unwrap_or_default();
            let config = crate::config::read_config(&jdkm_dir).unwrap_or_default();
            if config.close_behavior.as_deref() == Some("tray") {
                api.prevent_close();
                let _ = win_clone.hide();
                #[cfg(target_os = "macos")]
                macos_set_dock_visible(false);
            }
        }
    });
}
