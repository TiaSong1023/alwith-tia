import { invoke, isTauri } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { useSyncExternalStore } from "react"
import app from "../alwith.app.json"
import classic from "../assets/icons/classic.svg"
import green from "../assets/icons/green.svg"
import pink from "../assets/icons/pink.svg"
import red from "../assets/icons/red.svg"
import { resolveTheme, themeIds, validChoice, type ThemeChoice, type ThemeId } from "./seasonal-theme"

export const themeIcons = { classic, green, pink, red }
const key = app.identifier + ".kitty-theme"
const fallback = themeIds.find(id => app.icon === `assets/icons/${id}.svg`) ?? "pink"
const listeners = new Set<() => void>()
const main = isTauri() && getCurrentWindow().label === "main"

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(key)
    return validChoice(saved) ? saved : fallback
  } catch {
    return fallback
  }
}

function snapshot(choice: ThemeChoice) {
  const id = resolveTheme(choice)
  return { choice, id, icon: themeIcons[id] }
}

let current = snapshot(readChoice())
let midnight: number | undefined
function apply(next: typeof current) {
  document.documentElement.dataset.kittyTheme = next.id
  clearTimeout(midnight)
  if (next.choice === "auto") {
    const tomorrow = new Date()
    tomorrow.setHours(24, 0, 0, 0)
    midnight = window.setTimeout(refresh, Math.max(1, tomorrow.getTime() - Date.now()))
  }
  if (next.choice !== current.choice || next.id !== current.id) {
    current = next
    for (const listener of listeners) listener()
  }
}

async function updateIcon(theme: ThemeId) {
  if (isTauri()) await invoke("set_theme_icon", { theme })
}

// Shared storage synchronizes the other windows. The main window also handles
// local midnight and waking from sleep when no settings window is open.
function refresh() {
  const next = snapshot(readChoice())
  if (main && next.id !== current.id) void updateIcon(next.id).catch(console.error)
  apply(next)
}

function onStorage(event: StorageEvent) {
  // A selection from Settings has already changed the application-wide icon.
  if (event.key === key && validChoice(event.newValue)) apply(snapshot(event.newValue))
  else if (event.key === key || event.key === null) refresh()
}

apply(current)
if (main) void updateIcon(current.id).catch(console.error)
window.addEventListener("storage", onStorage)
window.addEventListener("focus", refresh)
if (import.meta.hot) import.meta.hot.dispose(() => {
  clearTimeout(midnight)
  window.removeEventListener("storage", onStorage)
  window.removeEventListener("focus", refresh)
})

export async function selectKittyTheme(choice: ThemeChoice) {
  const next = snapshot(choice)
  if (next.id !== current.id) await updateIcon(next.id)
  localStorage.setItem(key, choice)
  apply(next)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useKittyTheme() {
  return useSyncExternalStore(subscribe, () => current)
}
