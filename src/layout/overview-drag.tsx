import { FolderTree, MessageSquare, Smartphone } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { overviewDrop, panels, type Layout, type PanelId } from "./panel-layout"

const icons = { chat: MessageSquare, device: Smartphone, files: FolderTree }

type Slot = {
  id: PanelId
  button: HTMLElement
  pane: HTMLElement
  bounds: DOMRect
}
type Drag = {
  pointerId: number
  overlay: HTMLElement
  x: number
  y: number
  source: Slot
  slots: Slot[]
  active: boolean
}

// Atlas measures the outer panes and recreates the hit buttons. Move only their
// inert contents for a live preview, keeping pointer targets and React state fixed.
function place(slot: Slot, destination: Slot, half?: 0 | 1) {
  const width = destination.pane.offsetWidth / (half === undefined ? 1 : 2)
  const left = destination.pane.offsetLeft - slot.pane.offsetLeft + (half ? width : 0)
  slot.pane.style.setProperty("--preview-left", left + "px")
  slot.pane.style.setProperty("--preview-width", width + "px")
  slot.pane.dataset.previewing = ""
}

function clearPreview(slots: Slot[]) {
  for (const { button, pane } of slots) {
    delete button.dataset.drop
    delete pane.dataset.previewing
    pane.style.removeProperty("--preview-left")
    pane.style.removeProperty("--preview-width")
  }
}

function dropAt(layout: Layout, drag: Drag, event: PointerEvent) {
  const { clientX: x, clientY: y } = event
  const target = drag.slots.find(({ bounds: r }) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)
  if (!target || target === drag.source) return null
  const right = x >= target.bounds.left + target.bounds.width / 2
  const rtl = target.pane.matches(":dir(rtl)")
  const side = right === rtl ? 0 : 1
  const next = overviewDrop(layout, drag.source.id, target.id, side)
  const split = next.first.length > layout.first.length
  return { target, next, half: split ? side : undefined, right }
}

export function OverviewDrag({ layout, onDrop }: { layout: Layout; onDrop: (next: Layout) => void }) {
  const [badge, setBadge] = useState<{ id: PanelId; x: number; y: number } | null>(null)
  // A drop can recreate the overview buttons before the pointer's click arrives.
  const blocked = useRef(false)
  useEffect(() => {
    const ids = panels(layout)
    if (ids.length < 2) return
    let drag: Drag | null = null
    function down(e: PointerEvent) {
      if (drag || e.button !== 0 || !(e.target instanceof Element)) return
      blocked.current = false
      const overlay = e.target.closest<HTMLElement>("[data-atlas-overview-overlay]")
      const root = overlay?.parentElement
      if (!overlay || !root) return
      const slots: Slot[] = []
      for (const id of ids) {
        const button = root.querySelector<HTMLElement>(`[data-atlas-overview-target="${id}"]`)
        const pane = root.querySelector<HTMLElement>(`.main-screen-pane[data-screen-panel="${id}"]`)
        if (button && pane) slots.push({ id, button, pane, bounds: button.getBoundingClientRect() })
      }
      const source = slots.find(slot => slot.button === e.target)
      if (!source) return
      drag = { pointerId: e.pointerId, overlay, source, slots, x: e.clientX, y: e.clientY, active: false }
    }
    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.pointerId) return
      if (!drag.overlay.isConnected) return cancel()
      if (!drag.active && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return
      e.preventDefault()
      const { source, slots, overlay } = drag
      // The overlay survives Atlas remeasuring and replacing its buttons.
      // Capture only after the threshold so a click still opens the thumbnail.
      if (!drag.active && e.isTrusted) overlay.setPointerCapture(e.pointerId)
      if (!source.button.isConnected) {
        for (const slot of slots) {
          const button = overlay.querySelector<HTMLElement>(`[data-atlas-overview-target="${slot.id}"]`)
          if (!button) return cancel()
          slot.button = button
          slot.bounds = button.getBoundingClientRect()
        }
      }
      const drop = dropAt(layout, drag, e)
      const mark = drop?.half === undefined ? "over" : drop.half ? "end" : "start"
      setBadge({ id: source.id, x: e.clientX, y: e.clientY })
      // Do not repeatedly resize the editor while moving inside one target.
      if (drag.active && (drop ? drop.target.button.dataset.drop === mark : source.button.dataset.drop === "lifted")) return
      drag.active = true
      clearPreview(slots)
      source.button.dataset.drop = drop ? "source" : "lifted"
      if (!drop) return
      const { target, half, right } = drop
      target.button.dataset.drop = mark
      if (half === undefined) {
        place(source, target)
        place(target, source)
      } else {
        place(source, target, right ? 1 : 0)
        place(target, target, right ? 0 : 1)
      }
    }
    function cancel() {
      if (drag?.active) {
        blocked.current = true
        clearPreview(drag.slots)
        setBadge(null)
      }
      drag = null
    }
    function up(e: PointerEvent) {
      if (!drag || drag.pointerId !== e.pointerId) return
      const drop = drag.active && drag.overlay.isConnected && dropAt(layout, drag, e)
      cancel()
      if (drop) onDrop(drop.next)
    }
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    document.addEventListener("pointerdown", down, options)
    document.addEventListener("pointermove", move, options)
    document.addEventListener("pointerup", up, options)
    document.addEventListener("pointercancel", e => { if (e.pointerId === drag?.pointerId) cancel() }, options)
    document.addEventListener("lostpointercapture", e => {
      if (drag && e.pointerId === drag.pointerId && e.target === drag.overlay) cancel()
    }, options)
    // Pressing a thumbnail blurs the previously focused button. Only cancel
    // when the window itself loses focus, never on a descendant's blur.
    window.addEventListener("blur", cancel, { signal: controller.signal })
    window.addEventListener("resize", cancel, options)
    window.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !drag) return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }, options)
    document.addEventListener("click", e => {
      if (blocked.current && e.detail && e.target instanceof Element && e.target.closest("[data-atlas-overview-target]")) {
        e.preventDefault()
        e.stopPropagation()
      }
      blocked.current = false
    }, options)
    return () => { controller.abort(); cancel() }
  }, [layout, onDrop])
  if (!badge) return null
  const Icon = icons[badge.id]
  return createPortal(<div className="overview-drag-badge" aria-hidden="true"
    style={{ transform: `translate3d(${badge.x + 10}px, ${badge.y + 10}px, 0)` }}>
    <Icon size={22} />
  </div>, document.body)
}
