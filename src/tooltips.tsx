import { Tooltip } from "@base-ui/react/tooltip"
import { TooltipProvider } from "@nyssance/shadcn/vega/components/ui/tooltip"
import { useEffect, useId, useState, type ReactNode } from "react"

type Hint = { anchor: HTMLElement; label: string }

// Shell and editor controls also supply native titles. Handle them on demand,
// including in portals, without scanning or rewriting the whole document.
function TitleTooltip() {
  const [hint, setHint] = useState<Hint | null>(null)
  const id = useId()
  useEffect(() => {
    let active: HTMLElement | null = null
    let label = ""
    let dismissed = false
    const observer = new MutationObserver(() => {
      if (!active) return
      if (!active.hasAttribute("title")) return leave()
      if (active.title) show(active)
    })
    // A removed or hidden control may never dispatch pointerout.
    const visibility = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.target === active && !entry.isIntersecting)) leave()
    })
    function dismiss() {
      if (!active) return
      dismissed = true
      if (active.getAttribute("aria-describedby") === id) active.removeAttribute("aria-describedby")
      setHint(null)
    }
    function leave() {
      if (!active) return
      observer.disconnect()
      visibility.disconnect()
      dismiss()
      if (active.getAttribute("title") === "") active.title = label
      active = null
    }
    function show(anchor: HTMLElement) {
      label = anchor.title
      // An empty title also prevents inheriting a parent's native tooltip.
      anchor.title = ""
      if (dismissed) return
      if (!anchor.hasAttribute("aria-describedby") && anchor.ariaLabel !== label) {
        anchor.setAttribute("aria-describedby", id)
      }
      setHint({ anchor, label })
    }
    function enter(event: PointerEvent | FocusEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      if ("pointerType" in event && (event.pointerType === "touch" || event.buttons)) return
      if (event.type === "focusin" && !target.matches(":focus-visible")) return
      const anchor = target.closest("[title]")
      if (anchor === active) return
      leave()
      if (!(anchor instanceof HTMLElement) || !anchor.title.trim()) return
      active = anchor
      dismissed = !!target.closest("[data-base-ui-tooltip-trigger]")
      show(anchor)
      observer.observe(anchor, { attributes: true, attributeFilter: ["title"] })
      visibility.observe(anchor)
    }
    function exit(event: PointerEvent | FocusEvent) {
      if (event.relatedTarget instanceof Node && active?.contains(event.relatedTarget)) return
      leave()
    }
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    document.addEventListener("pointerover", enter, options)
    document.addEventListener("pointerout", exit, options)
    document.addEventListener("focusin", enter, options)
    document.addEventListener("focusout", exit, options)
    document.addEventListener("pointerdown", dismiss, options)
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") dismiss()
    }, options)
    document.addEventListener("scroll", dismiss, options)
    window.addEventListener("blur", leave, { signal: controller.signal })
    return () => {
      controller.abort()
      leave()
    }
  }, [id])
  if (!hint) return null
  return <Tooltip.Root open disableHoverablePopup>
    <Tooltip.Portal>
      <Tooltip.Positioner anchor={hint.anchor} sideOffset={4} className="isolate z-50 pointer-events-none">
        <Tooltip.Popup data-slot="tooltip-content" id={id} role="tooltip">
          {hint.label}
          <Tooltip.Arrow className="title-tooltip-arrow" />
        </Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
}

export function AppTooltips({ children }: { children: ReactNode }) {
  return <TooltipProvider>
    {children}
    <TitleTooltip />
  </TooltipProvider>
}
