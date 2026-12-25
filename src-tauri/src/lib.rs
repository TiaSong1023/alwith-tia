mod runtime;
mod theme_icon;

use tauri::Manager;

pub fn run() {
    let context = tauri::generate_context!();
    let builder = tauri::Builder::default()
        .runtime(tauri_runtime_wry::Wry::default())
        .plugin(tauri_plugin_log::Builder::new().level(log::LevelFilter::Info).build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_os::init())
        .plugin(alwith_desktop_shell::init("en"))
        .plugin(tauri_plugin_dialog::init())
        // Application extensions: packages under the app's data directory, the precompiled native
        // implementation from resources/native while developing.
        .plugin(alwith_extension::init(alwith_extension::Config {
            root: None,
            development_directory: native_development_directory(),
        }))
        // Model providers (API keys, custom providers) and skill documents: module-chat's plugin over this app's Runtime.
        .plugin(alwith_chat::init(alwith_chat::runtime_fn(|app| {
            app.state::<runtime::RuntimeState>().current()
        })))
        .plugin(alwith_fs::init(alwith_fs::Config {
            development_directory: native_development_directory(),
            ..Default::default()
        }))
        .plugin(alwith_device::init(alwith_device::DeviceConfig {
            development_directory: native_development_directory(),
            resources: native_development_directory().and_then(|p| p.parent().map(|dir| dir.to_owned())),
            ..Default::default()
        }))
        .plugin(alwith_store::init())
        .plugin(alwith_auth::init(alwith_auth::Config {
            development_directory: native_development_directory(),
            vibemon: None,
        }));
    #[cfg(feature = "hasgard-testing")]
    let builder = builder.plugin(tauri_plugin_hasgard::init());
    builder
        .manage(runtime::RuntimeState::default())
        .invoke_handler(tauri::generate_handler![
            runtime::runtime_start,
            runtime::runtime_send,
            theme_icon::set_theme_icon
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event && window.label() == "main" {
                runtime::shutdown_blocking(window.app_handle());
            }
        })
        .run(context)
        .expect("error while running tauri application");
}

/// Debug builds load the staged native libraries from the project; release builds use the bundled resources.
fn native_development_directory() -> Option<std::path::PathBuf> {
    #[cfg(debug_assertions)]
    {
        Some(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/native"))
    }
    #[cfg(not(debug_assertions))]
    {
        None
    }
}
