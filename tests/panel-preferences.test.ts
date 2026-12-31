import { expect, test } from "bun:test"
import { closePanel, enlarge, openPanel, panels, readLayout } from "../src/layout/panel-layout"
import { initialPanels, parsePanelPreferences, rememberPanels } from "../src/layout/panel-preferences"
import { toolIds } from "../src/layout/panel-tools"

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) }
  }
}

test("default panel settings preserve existing startup behavior and reject stale hidden shortcuts", () => {
  for (const raw of [null, "broken", "{}", '{"hidden":true}']) {
    expect(parsePanelPreferences(raw)).toEqual({ restore: true, hidden: [] })
  }
  const prefs = parsePanelPreferences('{"restore":false,"hidden":["chat","unknown","files","files"]}')
  expect(prefs).toEqual({ restore: false, hidden: ["files"] })
  expect(toolIds.filter(id => !prefs.hidden.includes(id))).toEqual(["device"])
})

test("startup restores only open tools, regardless of shortcut visibility or prior screen", () => {
  const storage = memoryStorage()
  const prefs = parsePanelPreferences('{"hidden":["files","device"]}')
  const open = openPanel(openPanel(readLayout(null), "device"), "files")
  rememberPanels(enlarge(open, "device"), prefs.restore, storage)
  const restarted = initialPanels(prefs.restore, storage)
  expect(panels(restarted)).toEqual(["files", "chat", "device"])
  rememberPanels(closePanel(restarted, "device"), prefs.restore, storage)
  expect(panels(initialPanels(prefs.restore, storage))).toEqual(["files", "chat"])
})

test("browser is a single restorable panel independent from its menu shortcut", () => {
  const storage = memoryStorage()
  const prefs = parsePanelPreferences('{"hidden":["browser","browser"]}')
  expect(prefs.hidden).toEqual(["browser"])
  const layout = readLayout('{"open":["files","device","browser"]}')
  rememberPanels(openPanel(layout, "browser"), prefs.restore, storage)
  expect(panels(initialPanels(true, storage))).toEqual(["files", "chat", "device", "browser"])
  expect(closePanel(layout, "browser").full).toEqual(["device"])
})

test("turning restore off ignores stale data and turning it back on captures live tools", () => {
  const storage = memoryStorage()
  const live = openPanel(readLayout(null), "device")
  rememberPanels(live, true, storage)
  expect(initialPanels(false, storage)).toEqual(readLayout(null))
  rememberPanels(live, false, storage)
  expect(initialPanels(true, storage)).toEqual(readLayout(null))
  rememberPanels(live, true, storage)
  expect(initialPanels(true, storage)).toEqual(live)
})
