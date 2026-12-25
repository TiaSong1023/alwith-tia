use tauri::{Manager, WebviewWindow};

// Only bundled artwork is accepted. The webview never supplies image data or paths.
#[tauri::command]
pub async fn set_theme_icon(window: WebviewWindow, theme: String) -> Result<(), String> {
    if !matches!(window.label(), "main" | "settings") {
        return Err("Unexpected theme source".into());
    }
    #[cfg(target_os = "macos")]
    macro_rules! icon {
        ($path:literal) => {
            include_bytes!(concat!("../", $path)).as_slice()
        };
    }
    #[cfg(not(target_os = "macos"))]
    macro_rules! icon {
        ($path:literal) => {
            tauri::include_image!($path)
        };
    }
    let selected = match theme.as_str() {
        "classic" => icon!("resources/theme-icons/classic/512x512.png"),
        "green" => icon!("resources/theme-icons/green/512x512.png"),
        "pink" => icon!("resources/theme-icons/pink/512x512.png"),
        "red" => icon!("resources/theme-icons/red/512x512.png"),
        _ => return Err("Unknown theme".into()),
    };

    #[cfg(target_os = "macos")]
    {
        use objc2::{AllocAnyThread, MainThreadMarker};
        use objc2_app_kit::{NSApplication, NSImage};
        use objc2_foundation::NSData;

        let (send, receive) = tokio::sync::oneshot::channel();
        window
            .run_on_main_thread(move || {
                let result = (|| {
                    let marker =
                        MainThreadMarker::new().ok_or("AppKit requires the main thread")?;
                    let app = NSApplication::sharedApplication(marker);
                    let image =
                        NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(selected))
                            .filter(|image| image.isValid())
                            .ok_or("Invalid theme icon")?;
                    // SAFETY: the application and the decoded image are live on AppKit's main thread.
                    unsafe { app.setApplicationIconImage(Some(&image)) };
                    Ok::<(), &'static str>(())
                })();
                let _ = send.send(result);
            })
            .map_err(|e| e.to_string())?;
        receive
            .await
            .map_err(|e| e.to_string())?
            .map_err(str::to_owned)
    }
    #[cfg(not(target_os = "macos"))]
    {
        window
            .app_handle()
            .get_webview_window("main")
            .ok_or("No main window")?
            .set_icon(selected)
            .map_err(|e| e.to_string())
    }
}
