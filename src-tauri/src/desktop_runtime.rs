use std::sync::OnceLock;

static LOCALE: OnceLock<String> = OnceLock::new();
static HOSTS: OnceLock<String> = OnceLock::new();
#[cfg(debug_assertions)]
static CACHE: OnceLock<std::path::PathBuf> = OnceLock::new();

pub fn initialize(config: &tauri::Config) {
    let mut hosts = vec!["tauri.localhost".to_owned()];
    if cfg!(debug_assertions)
        && let Some(url) = &config.build.dev_url
    {
        if let Some(host) = url.host_str() {
            hosts.push(match url.port() {
                Some(port) => format!("{host}:{port}"),
                None => host.to_owned(),
            });
        }
    }
    HOSTS.set(hosts.join(",")).unwrap();
    #[cfg(debug_assertions)]
    CACHE
        .set(
            std::path::PathBuf::from(std::env::var_os("HOME").expect("HOME"))
                .join("Library/Caches")
                .join(&config.identifier)
                .join("cef-development"),
        )
        .unwrap();
}

pub fn browser_locale() -> &'static str {
    LOCALE.get_or_init(|| {
        crate::cef_runtime::browser_locale(None, sys_locale::get_locale().as_deref())
    })
}
pub fn application_hosts() -> &'static str {
    HOSTS.get().unwrap()
}
#[cfg(debug_assertions)]
pub fn development_cache() -> &'static std::path::Path {
    CACHE.get().unwrap()
}

// Only the six display settings in our own former WebKit data store are eligible.
// WebKit stores strings as UTF-16LE. Never copy cookies, user content or other keys.
#[tauri::command]
pub async fn cef_legacy_preferences(
    app: tauri::AppHandle,
) -> Result<std::collections::BTreeMap<String, String>, String> {
    use std::fs;
    use tauri::Manager;
    let id = &app.config().identifier;
    let base = app
        .path()
        .home_dir()
        .map_err(|e| e.to_string())?
        .join("Library/WebKit")
        .join(id)
        .join("WebsiteData/Default");
    let mut preferences = std::collections::BTreeMap::new();
    if !base.is_dir() {
        return Ok(preferences);
    }
    let keys = [
        "language",
        "kitty-theme",
        "fileTree.hidden",
        "fileTree.width",
        "panels",
        "panelSettings",
    ]
    .map(|name| format!("'{id}.{name}'"))
    .join(",");
    let query = format!(
        "SELECT key,hex(value) FROM ItemTable WHERE key IN ({keys}) AND length(value) <= 16384"
    );
    let directories = |path: &std::path::Path| {
        fs::read_dir(path)
            .into_iter()
            .flatten()
            .flatten()
            .filter(|e| e.file_type().is_ok_and(|kind| kind.is_dir()))
            .map(|e| e.path())
    };
    for origin in directories(&base).flat_map(|group| directories(&group)) {
        let db = origin.join("LocalStorage/localstorage.sqlite3");
        if !db.is_file() || !db.canonicalize().is_ok_and(|p| p.starts_with(&base)) {
            continue;
        }
        let out = tokio::process::Command::new("/usr/bin/sqlite3")
            .args(["-init", "/dev/null", "-readonly"])
            .arg(db)
            .arg(&query)
            .output()
            .await
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Err("Unavailable WebKit preferences".into());
        }
        for row in String::from_utf8_lossy(&out.stdout).lines() {
            let Some((key, hex)) = row.split_once('|') else {
                continue;
            };
            if !hex.len().is_multiple_of(4) || !hex.is_ascii() {
                continue;
            }
            let units = (0..hex.len())
                .step_by(4)
                .map(|p| u16::from_str_radix(&hex[p..p + 4], 16).map(u16::swap_bytes))
                .collect::<Result<Vec<_>, _>>();
            if let Ok(units) = units
                && let Ok(value) = String::from_utf16(&units)
            {
                preferences.insert(key.to_owned(), value);
            }
        }
    }
    Ok(preferences)
}
