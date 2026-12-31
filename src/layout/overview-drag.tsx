import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { overviewDrop, panels, type Layout, type PanelId } from "./panel-layout"
import { canSplitFirst, carryX, containsPoint, overviewTarget, type Drop, type Slot } from "./overview-placement"
import { OverviewHint, Preview, type OverviewPreview, type Placement } from "./overview-preview"

type Props = { layout: Layout; onDrop: (next: Layout) => void }
type Press = { pointer: number; x: number; y: number; source: PanelId; overlay: HTMLElement }

// Animate inner surfaces only. Atlas owns the zoomed track and measures the
// outer regions to recreate its click targets, even during our transition.
function capture(root: HTMLElement) {
  const frames = new Map<HTMLElement, DOMRect>()
  for (const node of root.querySelectorAll<HTMLElement>(".main-screen-pane-body, [data-atlas-navigation-surface], .main-screen-leading > .desktop-shell-leading")) {
    if (node.offsetWidth) frames.set(node, node.getBoundingClientRect())
  }
  return frames
}

function animateLayout(before: ReturnType<typeof capture>) {
  if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  for (const [node, old] of before) {
    if (!node.isConnected || !node.offsetWidth) continue
    const box = node.getBoundingClientRect()
    if (!box.width || !box.height) continue
    const zoom = box.width / node.offsetWidth
    const dx = (old.left - box.left) / zoom
    const dy = (old.top - box.top) / zoom
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(old.width - box.width) < 1) continue
    node.animate([
      { transformOrigin: "0 0", transform: `translate(${dx}px,${dy}px) scale(${old.width / box.width},${old.height / box.height})` },
      { transformOrigin: "0 0", transform: "none" }
    ], { id: "overview-place", duration: 260, easing: "cubic-bezier(.22,.8,.25,1)" })
  }
}

function settle(root: HTMLElement) {
  for (const animation of root.getAnimations({ subtree: true })) {
    if (animation.id === "overview-place") animation.cancel()
  }
}

const leadingSelector = '[data-atlas-overview-target="leading"]'

function begin(layout: Layout, root: HTMLElement, source: PanelId, selected: boolean): OverviewPreview | null {
  const slots: Slot[] = []
  for (const id of panels(layout)) {
    const hit = root.querySelector<HTMLElement>(`[data-atlas-overview-target="${id}"]`)
    if (!hit) return null
    const { left, top, width, height } = hit.getBoundingClientRect()
    if (!width || !height) return null
    slots.push({ id, box: { left, top, width, height } })
  }
  const leading = root.querySelector(leadingSelector)?.getBoundingClientRect()
  return { source, slots, leading, canSplit: canSplitFirst(layout, source), selected, rtl: root.matches(":dir(rtl)") }
}

function targetAt(move: OverviewPreview, e: MouseEvent) {
  return overviewTarget(move.slots, move.source, move.canSplit, move.rtl, e.clientX, e.clientY)
}

function OverviewSession({ root, layout, onDrop }: Props & { root: HTMLElement }) {
  const [preview, show] = useState<OverviewPreview | null>(null)
  const [result, setResult] = useState<{ layout: Layout; placement: Placement } | null>(null)
  const before = useRef<ReturnType<typeof capture> | null>(null)
  const blocked = useRef(false)
  useLayoutEffect(() => {
    const frames = before.current
    if (!frames) return
    // The parent shell re-enters overview in its layout effect after this child.
    queueMicrotask(() => {
      if (before.current !== frames) return
      before.current = null
      if (root.hasAttribute("data-atlas-overview")) animateLayout(frames)
    })
    return () => {
      if (before.current === frames) before.current = null
      settle(root)
    }
  }, [layout, root])

  useLayoutEffect(() => {
    const ids = panels(layout)
    let press: Press | null = null
    let move: OverviewPreview | null = null
    function panelAt(node: EventTarget | null) {
      if (!(node instanceof Element) || !root.contains(node)) return
      return ids.find(id => id === node.getAttribute("data-atlas-overview-target"))
    }
    function cancel() {
      if (press && move) blocked.current = true
      press = null
      move = null
      root.style.removeProperty("--carry-x")
      root.style.removeProperty("--carry-y")
      show(null)
    }
    function finish(drop?: Drop) {
      if (!move || !drop) return cancel()
      const { source, rtl } = move
      cancel()
      const next = overviewDrop(layout, source, drop.target, drop.side)
      if (next === layout) return
      settle(root)
      before.current = capture(root)
      setResult({ layout: next, placement: { source, rtl } })
      onDrop(next)
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || press) return
      blocked.current = false
      const source = panelAt(e.target)
      if (move?.selected && move.source !== source) return
      const overlay = root.querySelector<HTMLElement>("[data-atlas-overview-overlay]")
      if (source && overlay) press = { pointer: e.pointerId, x: e.clientX, y: e.clientY, source, overlay }
    }
    function hover(drop?: Drop, overLeading = false) {
      if (!move || (move.drop?.target === drop?.target && move.drop?.side === drop?.side && !!move.overLeading === overLeading)) return
      move = { ...move, drop, overLeading }
      show(move)
    }
    function pointerMove(e: PointerEvent) {
      if (press) {
        if (press.pointer !== e.pointerId) return
        if (!press.overlay.isConnected) return cancel()
        if (!move || move.selected) {
          if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return
          settle(root)
          move = begin(layout, root, press.source, false)
          if (!move) return cancel()
          if (e.isTrusted) press.overlay.setPointerCapture(e.pointerId)
          show(move)
        }
        e.preventDefault()
        root.style.setProperty("--carry-x", carryX(move.slots[0].box, move.rtl, e.clientX, window.innerWidth) + "px")
        root.style.setProperty("--carry-y", Math.min(window.innerHeight - 40, e.clientY + 15) + "px")
      }
      if (move) hover(targetAt(move, e), move.leading && containsPoint(move.leading, e.clientX, e.clientY))
    }
    function up(e: PointerEvent) {
      if (!press || press.pointer !== e.pointerId) return
      if (move && !move.selected && press.overlay.isConnected) finish(targetAt(move, e))
      else press = null
    }
    function choiceAt(node: EventTarget | null): Drop | undefined {
      if (!move?.canSplit || !(node instanceof Element)) return
      const choice = node.closest<HTMLElement>(".overview-options [data-choice]")?.dataset.choice
      if (!choice) return
      const target = layout.first[0]
      if (choice === "swap") return { target }
      return { target, side: choice === "start" ? 0 : 1 }
    }
    function click(e: MouseEvent) {
      const id = panelAt(e.target)
      const choice = choiceAt(e.target)
      const leading = e.target instanceof Element && e.target.matches(leadingSelector)
      if (blocked.current && e.detail) {
        blocked.current = false
        if (id || choice || leading) {
          e.preventDefault()
          e.stopPropagation()
        }
        return
      }
      // Atlas opens a thumbnail on click. Select on the first click, then let
      // Atlas open it on a second click, or place it on another destination.
      if (move?.selected) {
        if (leading) {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        if (id === move.source) return cancel()
        const drop = choice ?? (e.detail ? targetAt(move, e) : id ? { target: id } : undefined)
        if (!drop && !(e.target instanceof Element && e.target.closest("[data-atlas-overview-target]"))) return cancel()
        e.preventDefault()
        e.stopPropagation()
        finish(drop)
      } else if (id && !move) {
        settle(root)
        move = begin(layout, root, id, true)
        if (!move) return
        e.preventDefault()
        e.stopPropagation()
        show(move)
      }
    }
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    document.addEventListener("pointerdown", down, options)
    document.addEventListener("pointermove", pointerMove, options)
    document.addEventListener("pointerup", up, options)
    document.addEventListener("click", click, options)
    document.addEventListener("focusin", e => {
      if (move?.selected && e.target instanceof Element && e.target.matches(":focus-visible")) {
        const id = panelAt(e.target)
        hover(choiceAt(e.target) ?? (id && id !== move.source ? { target: id } : undefined), e.target.matches(leadingSelector))
      }
    }, options)
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        settle(root)
        cancel()
      }
    }, options)
    document.addEventListener("pointercancel", e => { if (move?.selected || e.pointerId === press?.pointer) cancel() }, options)
    document.addEventListener("lostpointercapture", e => {
      if (press && e.pointerId === press.pointer && e.target === press.overlay) cancel()
    }, options)
    window.addEventListener("blur", cancel, { signal: controller.signal })
    window.addEventListener("resize", cancel, options)
    window.addEventListener("keydown", e => {
      if (move?.selected && move.canSplit && panelAt(e.target) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault()
        e.stopPropagation()
        finish({ target: layout.first[0], side: (e.key === "ArrowRight") === move.rtl ? 0 : 1 })
        return
      }
      if (e.key !== "Escape" || (!move && !press)) return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }, options)
    return () => {
      controller.abort()
      cancel()
    }
  }, [layout, onDrop, root])

  return createPortal(preview ? <Preview layout={layout} preview={preview} />
    : <OverviewHint layout={layout} placement={result?.layout === layout ? result.placement : undefined} />, root)
}

export function OverviewDrag(props: Props) {
  const [root, setRoot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const canvas = document.querySelector<HTMLElement>(".main-canvas-viewport")
    if (!canvas) return
    const sync = () => setRoot(canvas.hasAttribute("data-atlas-overview") ? canvas : null)
    const observer = new MutationObserver(sync)
    observer.observe(canvas, { attributes: true, attributeFilter: ["data-atlas-overview"] })
    sync()
    return () => observer.disconnect()
  }, [])
  if (!root || panels(props.layout).length < 2) return null
  return <OverviewSession {...props} root={root} />
}
