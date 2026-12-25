export const panelIds = ["files", "chat", "device"] as const
export type PanelId = typeof panelIds[number]
export type ToolPanel = Exclude<PanelId, "chat">
export type Layout = {
  first: PanelId[]
  full: PanelId[]
  chatSide: 0 | 1
}

export function panels(layout: Layout) {
  return [...layout.first, ...layout.full]
}

// Only the set of open tools survives a restart. Never restore a custom split or chat side.
export function readLayout(raw: string | null): Layout {
  let saved
  try { saved = JSON.parse(raw ?? "null") } catch { saved = null }
  const open = Array.isArray(saved?.open) ? saved.open : []
  const layout: Layout = { first: ["chat"], full: [], chatSide: 1 }
  return panelIds.reduce((state, id) =>
    id !== "chat" && (open.includes(id) || (id === "files" && open.includes("editor")))
      ? openPanel(state, id) : state, layout)
}

function withFirst(layout: Layout, first: PanelId[]): Layout {
  const side = first.indexOf("chat")
  return { ...layout, first, chatSide: first.length === 2 && side !== -1 ? (side === 0 ? 0 : 1) : layout.chatSide }
}

function split(layout: Layout, id: PanelId, side?: 0 | 1): Layout {
  const other = layout.first[0]
  const defaultLeft = id === "chat" ? layout.chatSide === 0 : other === "chat" && layout.chatSide === 1
  const left = side === undefined ? defaultLeft : side === 0
  return withFirst(layout, left ? [id, other] : [other, id])
}

export function openPanel(layout: Layout, id: PanelId): Layout {
  if (panels(layout).includes(id)) return layout
  return layout.first.length < 2 ? split(layout, id) : { ...layout, full: [...layout.full, id] }
}

export function closePanel(layout: Layout, id: ToolPanel): Layout {
  const first = layout.first.filter(value => value !== id)
  const full = layout.full.filter(value => value !== id)
  // A vacant half stays vacant. Only remove a screen once it has no panels at all.
  if (!first.length) first.push(full.shift()!)
  return { ...layout, first, full }
}

export function swapSplit(layout: Layout): Layout {
  if (layout.first.length !== 2) return layout
  return withFirst(layout, [...layout.first].reverse())
}

export function enlarge(layout: Layout, id: PanelId): Layout {
  if (layout.first.length !== 2 || !layout.first.includes(id)) return layout
  return { ...layout, first: layout.first.filter(value => value !== id), full: [id, ...layout.full] }
}

export function shrink(layout: Layout, id: PanelId, side?: 0 | 1): Layout {
  if (!layout.full.includes(id)) return layout
  if (layout.first.length === 1) return split({ ...layout, full: layout.full.filter(value => value !== id) }, id, side)
  return side === undefined ? layout : swapScreens(layout, id, layout.first[side])
}

export function canSwap(layout: Layout, source: PanelId, target: PanelId) {
  const open = panels(layout)
  return source !== target && open.includes(source) && open.includes(target)
    && (layout.full.includes(source) || layout.full.includes(target))
}

export function swapScreens(layout: Layout, source: PanelId, target: PanelId): Layout {
  if (!canSwap(layout, source, target)) return layout
  const exchange = (id: PanelId) => id === source ? target : id === target ? source : id
  return withFirst({ ...layout, full: layout.full.map(exchange) }, layout.first.map(exchange))
}

// Only a single first page has a free slot. All other drops exchange the two slots.
export function overviewDrop(layout: Layout, from: PanelId, to: PanelId, side: 0 | 1): Layout {
  if (from === to) return layout
  if (layout.first.includes(from) && layout.first.includes(to)) return swapSplit(layout)
  if (layout.first.length === 1 && layout.first[0] === to) return shrink(layout, from, side)
  return swapScreens(layout, from, to)
}

const minPanelWidth = 320

export function dividerAt(budget: number, x: number, pointerX = x) {
  // Below two minimum widths, share the available space equally.
  const min = Math.min(minPanelWidth, Math.floor(budget / 2))
  const max = budget - min
  const show = x >= max
  const progress = show && min > 0 ? Math.max(0, Math.min(1, (pointerX - max) / (min / 2))) : 0
  return {
    min, max, width: Math.max(min, Math.min(Math.round(x), max)),
    mask: show ? min / 2 : 0, progress, armed: progress === 1
  }
}

export function paneWidth(layout: Layout, id: PanelId, fraction: number, budget: number, viewport: number) {
  if (!layout.first.includes(id)) return viewport
  if (layout.first.length === 1) return budget
  const { width } = dividerAt(budget, budget * fraction)
  return layout.first[0] === id ? width : budget - width
}
