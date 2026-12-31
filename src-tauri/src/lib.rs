#[cfg(target_os = "macos")]
mod browser_ai;
#[cfg(target_os = "macos")]
mod browser_chrome;
#[cfg(target_os = "macos")]
mod browser_extensions;
#[cfg(target_os = "macos")]
mod browser_logins;
#[cfg(target_os = "macos")]
mod browser_point;
#[cfg(target_os = "macos")]
mod browser_protocol;
#[cfg(target_os = "macos")]
mod browser_site;
#[cfg(target_os = "macos")]
mod cef_runtime;
#[cfg(target_os = "macos")]
mod desktop_runtime;
mod runtime;
#[cfg(target_os = "macos")]
mod secret_store;
mod theme_icon;
#[cfg(target_os = "macos")]
mod web_automation;

use tauri::Manager;

#[cfg_attr(target_os = "macos", tauri_runtime_cef::cef_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    #[cfg(target_os = "macos")]
    desktop_runtime::initialize(context.config());
    let builder = tauri::Builder::default();
    #[cfg(not(target_os = "macos"))]
    let builder = builder.runtime(tauri_runtime_wry::Wry::default());
    #[cfg(target_os = "macos")]
    let builder = builder
        .runtime(cef_runtime::create())
        .manage(browser_ai::BrowserAi::default())
        .on_web_content_process_terminate(|webview, _| {
            if webview.label().starts_with("browser-") {
                browser_chrome::guest_crashed(webview.app_handle(), webview.label());
            }
        })
        .setup(|app| {
            // Atlas' native macOS touch hook targets Wry. Chromium supplies an NSView
            // and delivers wheel gestures to the web surface directly.
            app.get_webview_window("main").expect("main window").set_effects(
                tauri::window::EffectsBuilder::new()
                    .effect(tauri::window::Effect::UnderWindowBackground)
                    .build(),
            )?;
            browser_ai::start(app.handle())?;
            app.manage(browser_logins::Logins::persistent(
                app.path().app_data_dir()?.join("browser-logins.json"),
                &app.config().identifier,
            ));
            Ok(())
        });
    let builder = builder
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_os::init())
        .plugin(alwith_desktop_shell::init_with_options(
            Some("en"),
            if cfg!(target_os = "macos") {
                alwith_desktop_shell::ShellOptions::new().host_native_window(true)
            } else {
                alwith_desktop_shell::ShellOptions::new()
            },
        ))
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
            resources: native_development_directory()
                .and_then(|p| p.parent().map(|dir| dir.to_owned())),
            ..Default::default()
        }))
        .plugin(alwith_store::init())
        .plugin(alwith_auth::init(alwith_auth::Config {
            development_directory: native_development_directory(),
            vibemon: None,
        }));
    #[cfg(all(feature = "hasgard-testing", target_os = "macos"))]
    let builder = builder.plugin(tauri_plugin_hasgard::init_cef());
    #[cfg(all(feature = "hasgard-testing", not(target_os = "macos")))]
    let builder = builder.plugin(tauri_plugin_hasgard::init());
    let core: fn(tauri::ipc::Invoke) -> bool = tauri::generate_handler![
        runtime::runtime_start,
        runtime::runtime_send,
        theme_icon::set_theme_icon
    ];
    #[cfg(target_os = "macos")]
    let browser: fn(tauri::ipc::Invoke) -> bool = tauri::generate_handler![
        desktop_runtime::cef_legacy_preferences,
        cef_runtime::cef_open_guest,
        cef_runtime::cef_close_guest,
        cef_runtime::cef_navigate_guest,
        cef_runtime::cef_guest_history,
        cef_runtime::cef_guest_metadata,
        browser_chrome::cef_set_guest_zoom,
        browser_chrome::cef_guest_find,
        browser_extensions::cef_guest_extension_actions,
        browser_extensions::cef_guest_extension_trigger,
        browser_extensions::cef_guest_extension_activate,
        browser_extensions::cef_guest_tab_state,
        browser_extensions::cef_guest_window_focus,
        browser_chrome::cef_take_tab_requests,
        browser_extensions::cef_extension_popup_state,
        browser_chrome::cef_guest_permission,
        browser_chrome::cef_guest_page_state,
        browser_chrome::cef_guest_dialog,
        browser_chrome::cef_guest_context_menu,
        browser_chrome::cef_guest_save,
        browser_chrome::cef_guest_print,
        browser_chrome::cef_guest_inspect,
        browser_chrome::cef_guest_mute,
        browser_site::cef_guest_site_permissions,
        browser_site::cef_guest_reset_site,
        browser_site::cef_clear_browsing_data,
        browser_point::cef_guest_point,
        browser_point::cef_guest_region_screenshot,
        browser_point::cef_guest_wheel,
        browser_logins::cef_guest_login_answer,
        browser_logins::cef_logins,
        browser_logins::cef_guest_logins,
        browser_logins::cef_guest_fill_login,
        browser_logins::cef_guest_suggest_password,
        browser_logins::cef_delete_login,
        browser_logins::cef_import_logins,
        browser_chrome::cef_guest_auth,
        browser_chrome::cef_cancel_download,
        web_automation::web_automation_execute,
        web_automation::web_automation_cancel,
        web_automation::web_automation_controls,
        web_automation::web_automation_takeover,
        browser_ai::cef_browser_open_url,
        browser_ai::cef_browser_context,
        browser_ai::cef_preview_ready,
        browser_ai::cef_browser_bind,
        browser_ai::cef_browser_quick_chat,
        browser_ai::cef_browser_tabs_ready,
        browser_ai::cef_browser_revoke
    ];
    builder
        .manage(runtime::RuntimeState::default())
        .invoke_handler(move |invoke| {
            let label = invoke.message.webview().label().to_owned();
            if !matches!(label.as_str(), "main" | "settings" | "guide") {
                return false;
            }
            #[cfg(target_os = "macos")]
            if label == "main"
                && (invoke.message.command().starts_with("cef_")
                    || invoke.message.command().starts_with("web_automation_"))
            {
                return browser(invoke);
            }
            core(invoke)
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event
                && window.label() == "main"
            {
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
