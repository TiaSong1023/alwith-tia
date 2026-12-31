import { isTauri } from "@tauri-apps/api/core"
import { platform } from "@tauri-apps/plugin-os"

// Only the macOS host is packaged with Chromium and its browser helpers.
export const browserAvailable = typeof window !== "undefined" && isTauri() && platform() === "macos"
