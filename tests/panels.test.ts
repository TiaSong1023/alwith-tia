import { expect, test } from "bun:test"
import { createMemoryAdapter } from "@alwith/module-fs/testing"
import { createProjectFiles } from "../src/layout/file-controllers"
import { resolveAtlasBlocks } from "@nyssance/atlas/layout"
import {
  canSwap, closePanel, dividerAt, enlarge, openPanel, overviewDrop, panels, paneWidth, readLayout, shrink, swapScreens, swapSplit,
  type Layout, type PanelId
} from "../src/layout/panel-layout"
import { canSplitFirst, carryX, containsPoint, overviewTarget, panelDestination } from "../src/layout/overview-placement"

const start = readLayout(null)
const split = openPanel(start, "files")
const three = openPanel(split, "device")

test("launch resets the chat side, discards unknown tools and merges legacy editor and tree", () => {
  expect(readLayout("broken")).toEqual({ first: ["chat"], full: [], chatSide: 1 })
  expect(readLayout(JSON.stringify({ order: ["device", "editor", "chat"], open: ["chat", "old", "files", "files"] }))).toEqual(split)
  expect(readLayout(JSON.stringify({ open: ["editor"] }))).toEqual(split)
  expect(readLayout(JSON.stringify({ open: ["device", "files"], chatSide: 0 }))).toEqual(three)
})

test("open only fills an empty split for new panels, never for existing ones", () => {
  expect(three).toEqual({ first: ["files", "chat"], full: ["device"], chatSide: 1 })
  const empty = closePanel(three, "files")
  expect(empty.first).toEqual(["chat"])
  expect(openPanel(empty, "device")).toBe(empty)
  expect(openPanel(empty, "files")).toEqual(three)
  const left = closePanel(swapSplit(split), "files")
  expect(openPanel(left, "device").first).toEqual(["chat", "device"])
})

test("opening additional distinct tools appends full screens without a page limit", () => {
  const ids = Array.from({ length: 50 }, (_, i) => ("tool" + i) as PanelId)
  const many = ids.reduce(openPanel, three)
  expect(many.full).toEqual(["device", ...ids])
  expect(enlarge(many, "chat").full).toEqual(["chat", "device", ...ids])
  expect(shrink(many, ids[20], 0).full[21]).toBe("files")
  expect(swapScreens(many, ids[0], ids[49]).full.slice(1, 4)).toEqual([ids[49], ids[1], ids[2]])
})

test("chat can leave the first screen, two tools can share it and either slot can be exchanged", () => {
  const fullChat = enlarge(three, "chat")
  expect(fullChat.full).toEqual(["chat", "device"])
  expect(shrink(fullChat, "chat")).toEqual(three)
  const tools = shrink(fullChat, "device")
  expect(tools.first).toEqual(["files", "device"])
  expect(shrink(tools, "chat")).toBe(tools)
  expect(shrink(tools, "chat", 1)).toEqual(three)
  expect(shrink(tools, "chat", 0)).toEqual({ first: ["chat", "device"], full: ["files"], chatSide: 0 })
  expect(swapScreens(tools, "chat", "device")).toEqual(three)
  expect(closePanel(closePanel(tools, "device"), "files").first).toEqual(["chat"])
})

test("split on the chosen side remembers chat placement and preserves remaining screens", () => {
  const full = enlarge(three, "chat")
  const left = shrink(full, "chat", 0)
  expect(left).toEqual({ first: ["chat", "files"], full: ["device"], chatSide: 0 })
  expect(shrink(full, "chat", 1)).toEqual(three)
  expect(shrink(full, "device", 0).first).toEqual(["device", "files"])
  expect(shrink(full, "device", 1).first).toEqual(["files", "device"])
  expect(shrink(full, "device", 1).full).toEqual(["chat"])
  expect(shrink(enlarge(left, "files"), "files", 0)).toEqual(three)
  expect(shrink(full, "files", 0)).toBe(full)
})

test("overview swaps either half with another panel without changing the page count", () => {
  expect(overviewDrop(split, "chat", "files", 0)).toEqual(swapSplit(split))
  expect(overviewDrop(three, "files", "chat", 1)).toEqual(swapSplit(three))
  const tools = overviewDrop(three, "device", "chat", 0)
  expect(tools).toEqual({ first: ["files", "device"], full: ["chat"], chatSide: 1 })
  expect(overviewDrop(tools, "files", "chat", 1)).toEqual({ first: ["chat", "device"], full: ["files"], chatSide: 0 })
  expect(overviewDrop(tools, "chat", "device", 1)).toEqual(three)
})

test("overview exchanges whole screens by default, including when targeting the first screen", () => {
  const single = enlarge(three, "chat")
  const swapped = overviewDrop(single, "chat", "files")
  expect(swapped).toEqual({ first: ["chat"], full: ["files", "device"], chatSide: 1 })
  expect(overviewDrop(swapped, "files", "chat")).toEqual(single)
  expect(overviewDrop(single, "device", "files")).toEqual({ first: ["device"], full: ["chat", "files"], chatSide: 1 })
  expect(overviewDrop(single, "files", "chat")).toEqual(swapped)
  expect(overviewDrop(single, "device", "chat").full).toEqual(["device", "chat"])
})

test("overview headings follow the moving panel to the resulting screen and physical side", () => {
  const single = enlarge(three, "chat")
  const destination = (layout: Layout, from: PanelId, to: PanelId, side?: 0 | 1, rtl = false) =>
    panelDestination(overviewDrop(layout, from, to, side), from, rtl)
  expect(destination(single, "device", "files")).toEqual({ screen: 1, side: undefined })
  expect(destination(single, "device", "chat")).toEqual({ screen: 2, side: undefined })
  expect(destination(single, "files", "device")).toEqual({ screen: 3, side: undefined })
  expect(destination(three, "files", "device")).toEqual({ screen: 2, side: undefined })
  expect(destination(three, "files", "chat")).toEqual({ screen: 1, side: "right" })
  expect(destination(three, "chat", "files")).toEqual({ screen: 1, side: "left" })
  for (const rtl of [false, true]) {
    for (const side of [0, 1] as const) {
      const position = { screen: 1, side: (side === 1) !== rtl ? "right" : "left" }
      expect(destination(single, "device", "files", side, rtl)).toEqual(position)
      expect(destination(three, "device", three.first[side], undefined, rtl)).toEqual(position)
    }
  }
})

test("the badge stops inside the workspace without turning a fixed-screen release into a drop", () => {
  const first = { left: 300, top: 50, width: 300, height: 200 }
  for (const rtl of [false, true]) {
    const leading = { ...first, left: rtl ? 600 : 0 }
    const x = leading.left + 150
    expect(containsPoint(leading, x, 50)).toBe(true)
    expect(containsPoint(leading, x, 250)).toBe(false)
    expect(containsPoint(first, carryX(first, rtl, x, 900), 100)).toBe(true)
    expect(overviewTarget([{ id: "files", box: first }], "chat", true, rtl, x, 100)).toBeUndefined()
    expect(carryX(first, rtl, 450, 900)).toBe(rtl ? 435 : 465)
  }
})

test("overview offers a full-width swap row above two half-width splits inside screen one", () => {
  const single = enlarge(three, "chat")
  const first = { left: 100, top: 50, width: 300, height: 200 }
  const slots = panels(single).map((id, index) => ({ id, box: { ...first, left: 100 + index * 300 } }))
  const hit = (x: number, y: number, rtl = false) => overviewTarget(slots, "chat", canSplitFirst(single, "chat"), rtl, x, y)
  for (const x of [399, 330, 250, 120, 100]) expect(hit(x, 153)).toEqual({ target: "files" })
  expect(hit(100, 154)).toEqual({ target: "files", side: 0 })
  expect(hit(250, 154)).toEqual({ target: "files", side: 1 })
  expect(hit(399, 249, true)).toEqual({ target: "files", side: 0 })
  expect(hit(249, 249, true)).toEqual({ target: "files", side: 1 })
  expect(hit(200, 250)).toBeUndefined()
  expect(hit(440, 120)).toBeUndefined()
  expect(hit(820, 240)).toEqual({ target: "device" })
  expect(canSplitFirst(three, "device")).toBe(false)
  expect(canSplitFirst(single, "files")).toBe(false)
  expect(overviewTarget(slots, "chat", false, false, 375, 238)).toEqual({ target: "files" })
})

test("only an explicit side on a single first screen merges pages", () => {
  const two = enlarge(split, "chat")
  expect(overviewDrop(two, "chat", "files")).toEqual({ first: ["chat"], full: ["files"], chatSide: 1 })
  expect(overviewDrop(two, "chat", "files", 1)).toEqual(split)
  expect(overviewDrop(two, "chat", "files", 0)).toEqual(swapSplit(split))
  const single = enlarge(three, "chat")
  expect(overviewDrop(single, "chat", "files", 0)).toEqual(swapSplit(three))
  expect(overviewDrop(single, "chat", "files", 1)).toEqual(three)
  expect(overviewDrop(single, "device", "chat", 0).full).toEqual(["device", "chat"])
  expect(overviewDrop(single, "files", "device", 1).full).toEqual(["chat", "files"])
  expect(overviewDrop(single, "files", "files", 1)).toBe(single)
  expect(overviewDrop(single, "leading" as PanelId, "files", 0)).toBe(single)
  expect(overviewDrop(split, "chat", "device", 1)).toBe(split)
})

test("cross-screen swaps exclude the leading screen and closed panels", () => {
  const full = enlarge(three, "files")
  expect(swapScreens(full, "device", "files").full).toEqual(["device", "files"])
  expect(swapScreens(full, "chat", "device").first).toEqual(["device"])
  expect(canSwap(full, "leading" as PanelId, "chat")).toBe(false)
  expect(canSwap(split, "chat", "device")).toBe(false)
  expect(canSwap(three, "chat", "files")).toBe(false)
  expect(canSwap(three, "chat", "chat")).toBe(false)
})

test("divider clamps left, reveals half the right minimum and disarms on retreat", () => {
  const at = (x: number) => dividerAt(1200, x)
  expect(at(0).width).toBe(320)
  expect(at(879).mask).toBe(0)
  expect(at(880)).toMatchObject({ width: 880, mask: 160, armed: false })
  expect(at(880).progress).toBe(0)
  expect(at(960).progress).toBe(0.5)
  expect(at(1100).progress).toBe(1)
  expect(at(920).progress).toBe(0.25)
  expect(dividerAt(0, 0).armed).toBe(false)
  expect(at(1040).armed).toBe(true)
  expect(at(1039).armed).toBe(false)
  expect(dividerAt(1200, 1048, 1039).armed).toBe(false)
  expect(dividerAt(1200, 1031, 1040).armed).toBe(true)
})

test("either side stops at the same minimum for every panel pairing", () => {
  for (const layout of [three, swapScreens(three, "device", "chat"), swapScreens(three, "device", "files")]) {
    for (const order of [layout, swapSplit(layout)]) {
      for (const budget of [600, 641, 1216]) {
        const minimum = Math.min(320, Math.floor(budget / 2))
        expect(paneWidth(order, order.first[0], 0, budget, budget)).toBe(minimum)
        expect(paneWidth(order, order.first[1], 1, budget, budget)).toBe(minimum)
      }
    }
  }
})

test("Atlas renders only the first split across window sizes and never backfills a vacancy", () => {
  for (const budget of [652, 752, 1216, 2400]) {
    for (const layout of [three, enlarge(three, "chat"), closePanel(three, "files"), swapSplit(three)]) {
      for (const ratio of [0.05, 0.5, 0.9]) {
        const nextScreen = budget + 248
        const blocks = panels(layout).map(name => ({ name, min: 1, width: paneWidth(layout, name, ratio, budget, nextScreen) }))
        const widths = resolveAtlasBlocks({ screen: budget, nextScreen, blocks })
        expect(layout.first.reduce((sum, id) => sum + widths[id], 0)).toBe(budget)
        for (const id of layout.full) expect(widths[id]).toBe(nextScreen)
      }
    }
  }
})

test("every reachable arrangement keeps one chat, no duplicates and a nonempty first screen", () => {
  const queue: Layout[] = [start]
  const seen = new Set<string>()
  for (const layout of queue) {
    const key = JSON.stringify(layout)
    if (seen.has(key)) continue
    seen.add(key)
    const all = panels(layout)
    expect(all).toContain("chat")
    expect(new Set(all).size).toBe(all.length)
    expect([1, 2]).toContain(layout.first.length)
    if (layout.first.length === 2 && layout.first.includes("chat")) expect(layout.first[layout.chatSide]).toBe("chat")
    queue.push(swapSplit(layout), openPanel(layout, "files"), openPanel(layout, "device"))
    for (const id of all) {
      if (id !== "chat") queue.push(closePanel(layout, id))
      queue.push(enlarge(layout, id), shrink(layout, id, 0), shrink(layout, id, 1))
      for (const target of all) queue.push(swapScreens(layout, id, target))
    }
  }
  expect(seen.size).toBeGreaterThan(20)
})

test("tree selection replaces a preview tab but preserves a pinned document", async () => {
  const files = createProjectFiles("/work", createMemoryAdapter({ "/work/a.txt": "a", "/work/b.txt": "b" }),
    async () => "cancel", e => { throw e }, async () => false)
  const { tabs } = files
  try {
    expect(tabs.getSnapshot().tabs[0]?.kind).toBe("new")
    await tabs.openFile("/work/a.txt")
    const b = await tabs.openFile("/work/b.txt")
    expect(tabs.getSnapshot().tabs).toHaveLength(1)
    tabs.keep(b.id)
    await tabs.openFile("/work/a.txt")
    expect(tabs.getSnapshot().tabs).toHaveLength(2)
    tabs.openNewTab()
    expect(tabs.getSnapshot().tabs).toHaveLength(3)
    tabs.activate(b.id)
    expect(files.editor.getSnapshot().activeId).toBe(b.id)
  } finally { files.dispose() }
})

test("the tree and editor share renames, unsaved change protection and saved bytes", async () => {
  const adapter = createMemoryAdapter({ "/work/one.txt": "hello" })
  const files = createProjectFiles("/work", adapter, async () => "cancel", e => { throw e }, async () => false)
  const { tree, editor } = files
  try {
    await tree.refresh()
    expect(tree.getSnapshot().rows.some(row => row.path === "/work/one.txt")).toBe(true)
    const doc = await editor.open("/work/one.txt")
    editor.update(doc.id, "edited")
    expect(await editor.requestClose(doc.id)).toBe(false)
    await tree.rename(doc.path, "two.txt")
    expect(editor.getSnapshot().documents[0]?.path).toBe("/work/two.txt")
    await editor.save(doc.id)
    expect(new TextDecoder().decode(await adapter.readFile("/work/two.txt"))).toBe("edited")
    expect(await editor.requestClose(doc.id)).toBe(true)
  } finally { files.dispose() }
})

test("a conflicting disk change cannot silently overwrite an edit", async () => {
  const path = "/work/one.md"
  const adapter = createMemoryAdapter({ [path]: "one" })
  const files = createProjectFiles("/work", adapter, async () => "cancel", e => { throw e }, async () => false)
  try {
    const doc = await files.editor.open(path)
    files.editor.update(doc.id, "two")
    await adapter.writeFile(path, new TextEncoder().encode("external"), { mode: "replace" })
    await expect(files.editor.save(doc.id)).rejects.toThrow()
    expect(files.editor.getSnapshot().documents[0]?.dirty).toBe(true)
    expect(new TextDecoder().decode(await adapter.readFile(path))).toBe("external")
  } finally { files.dispose() }
})
