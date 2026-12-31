import { invoke } from "@tauri-apps/api/core"
import app from "../alwith.app.json"
import { browserAvailable } from "./features/browser/availability"

// Restore old WebKit preferences before theme, i18n and the panel layout read localStorage.
if (browserAvailable) {
  try {
    const migrated = app.identifier + ".migratedWebKit"
    if (!localStorage.getItem(migrated)) {
      const preferences = await invoke<Record<string, string>>("cef_legacy_preferences")
      for (const [key, value] of Object.entries(preferences)) {
        if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
      }
      localStorage.setItem(migrated, "1")
    }
  } catch (error) {
    console.warn("Could not restore legacy display preferences", error)
  }
}
await import("./main")
