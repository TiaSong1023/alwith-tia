import { invoke, isTauri } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { useSyncExternalStore } from "react"
import app from "../alwith.app.json"
import classic from "../assets/icons/classic.svg"
import green from "../assets/icons/green.svg"
import pink from "../assets/icons/pink.svg"
import red from "../assets/icons/red.svg"
import { resolveTheme, themeIds, type ThemeId } from "./seasonal-theme"
import { accentPalette, readAppearance, type Appearance } from "./appearance"

export const themeIcons = { classic, green, pink, red }
const key = app.identifier + ".kitty-theme"
const fallback = themeIds.find(id => app.icon === `assets/icons/${id}.svg`) ?? "pink"
const listeners = new Set<() => void>()
const main = isTauri() && getCurrentWindow().label === "main"

function readChoice() {
  try {
    return readAppearance(localStorage.getItem(key), fallback)
  } catch {
    return readAppearance(null, fallback)
  }
}

function snapshot(settings: Appearance) {
  const id = settings.mode === "basic" ? "classic" : resolveTheme(settings.choice)
  return { ...settings, id, icon: themeIcons[id] }
}

let current = snapshot(readChoice())
let midnight: number | undefined
function apply(next: typeof current) {
  const root = document.documentElement
  root.dataset.themeMode = next.mode
  if (next.mode === "basic") {
    delete root.dataset.kittyTheme
    const palette = accentPalette(next)
    root.style.setProperty("--basic-light", palette.light)
    root.style.setProperty("--basic-dark", palette.dark)
    root.style.setProperty("--basic-swatch", palette.color)
  } else {
    root.dataset.kittyTheme = next.id
  }
  clearTimeout(midnight)
  if (next.mode === "advanced" && next.choice === "auto") {
    const tomorrow = new Date()
    tomorrow.setHours(24, 0, 0, 0)
    midnight = window.setTimeout(refresh, Math.max(1, tomorrow.getTime() - Date.now()))
  }
  if (next.mode !== current.mode || next.choice !== current.choice || next.id !== current.id ||
      next.accent !== current.accent || next.custom !== current.custom) {
    current = next
    for (const listener of listeners) listener()
  }
}

async function updateIcon(theme: ThemeId) {
  if (isTauri()) await invoke("set_theme_icon", { theme })
}

function refresh() {
  const next = snapshot(readChoice())
  if (main && next.id !== current.id) void updateIcon(next.id).catch(console.error)
  apply(next)
}

function onStorage(event: StorageEvent) {
  // The selecting window already updated the application-wide icon.
  if (event.key === key || event.key === null) apply(snapshot(readChoice()))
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

export async function selectAppearance(change: Partial<Appearance>) {
  const { mode, choice, accent, custom } = current
  const settings = { mode, choice, accent, custom, ...change }
  const next = snapshot(settings)
  if (next.id !== current.id) await updateIcon(next.id)
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch (error) {
    if (next.id !== current.id) await updateIcon(current.id)
    throw error
  }
  apply(next)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useKittyTheme() {
  return useSyncExternalStore(subscribe, () => current)
}
