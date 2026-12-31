import { useSyncExternalStore } from "react"
import app from "../../alwith.app.json"
import { panelIds, panels, readLayout, type Layout, type ToolPanel } from "./panel-layout"

const settingsKey = app.identifier + ".panelSettings"
const openKey = app.identifier + ".panels"
const changed = "workspace:panel-settings"

export type PanelPreferences = { restore: boolean; hidden: ToolPanel[] }

export function parsePanelPreferences(raw: string | null): PanelPreferences {
  let saved
  try { saved = JSON.parse(raw ?? "null") } catch { saved = null }
  const hidden = Array.isArray(saved?.hidden) ? saved.hidden : []
  return {
    restore: saved?.restore !== false,
    hidden: panelIds.filter((id): id is ToolPanel => id !== "chat" && hidden.includes(id))
  }
}

function subscribe(notify: () => void) {
  const stored = (event: StorageEvent) => {
    if (event.key === settingsKey || event.key === null) notify()
  }
  window.addEventListener("storage", stored)
  window.addEventListener(changed, notify)
  return () => {
    window.removeEventListener("storage", stored)
    window.removeEventListener(changed, notify)
  }
}

export function usePanelPreferences() {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(settingsKey))
  return parsePanelPreferences(raw)
}

export function savePanelPreferences(next: PanelPreferences) {
  localStorage.setItem(settingsKey, JSON.stringify(next))
  window.dispatchEvent(new Event(changed))
}

// Restoring an open pane and showing a shortcut to it are independent choices.
export function initialPanels(restore: boolean, storage: Pick<Storage, "getItem"> = localStorage) {
  return readLayout(restore ? storage.getItem(openKey) : null)
}

export function rememberPanels(layout: Layout, restore: boolean, storage: Pick<Storage, "setItem" | "removeItem"> = localStorage) {
  if (!restore) {
    storage.removeItem(openKey)
    return
  }
  const open = panels(layout).filter(id => id !== "chat")
  storage.setItem(openKey, JSON.stringify({ open }))
}
