import type { Layout, PanelId } from "./panel-layout"

export type Box = Pick<DOMRect, "left" | "top" | "width" | "height">
export type Slot = { id: PanelId; box: Box }
export type Drop = { target: PanelId; side?: 0 | 1 }

// The visual grid and pointer hit testing share the same boundary. Margins
// and gaps also accept a drop, so the user can aim at an entire region.
export const swapRow = 0.52

export function containsPoint(box: Box, x: number, y: number) {
  return x >= box.left && x < box.left + box.width && y >= box.top && y < box.top + box.height
}

// Only constrain the badge. Drop detection must always use the real pointer.
export function carryX(first: Box, rtl: boolean, x: number, viewport: number) {
  const inset = 6
  return rtl
    ? Math.min(first.left + first.width - inset, Math.max(120, x - 15))
    : Math.max(first.left + inset, Math.min(viewport - 120, x + 15))
}

export function canSplitFirst(layout: Layout, source: PanelId) {
  return layout.first.length === 1 && layout.full.includes(source)
}

// Read the moving panel's position from the proposed or committed layout.
export function panelDestination(layout: Layout, source: PanelId, rtl: boolean) {
  const slot = layout.first.indexOf(source)
  if (slot !== -1) {
    const side = layout.first.length === 1 ? undefined : (slot === 1) !== rtl ? "right" : "left"
    return { screen: 1, side }
  }
  const page = layout.full.indexOf(source)
  return page === -1 ? undefined : { screen: page + 2, side: undefined }
}

export function overviewTarget(slots: Slot[], source: PanelId, canSplit: boolean, rtl: boolean,
  x: number, y: number): Drop | undefined {
  const hit = slots.find(({ id, box }) => id !== source && containsPoint(box, x, y))
  if (!hit) return
  const { id, box } = hit
  if (canSplit && hit === slots[0] && y >= box.top + box.height * swapRow) {
    const right = x >= box.left + box.width / 2
    return { target: id, side: right === rtl ? 0 : 1 }
  }
  return { target: id }
}
