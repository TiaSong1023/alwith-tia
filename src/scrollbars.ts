// One listener per window also covers dynamically mounted panes and portals.
const timers = new WeakMap<HTMLElement, number>()
function onScroll(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  const area = target.matches('[data-slot="scroll-area-viewport"]') ? target.parentElement : null
  if (area) {
    // Base UI positions its thumb using a 16px minimum. Compensate for our
    // larger grip proportionally so it reaches both ends of the same track.
    const range = target.scrollHeight - target.clientHeight
    const progress = range > 0 ? Math.max(0, Math.min(1, target.scrollTop / range)) : 0
    area.style.setProperty("--scroll-progress", String(progress))
  }
  const owner = area ?? target
  const previous = timers.get(owner)
  if (previous !== undefined) window.clearTimeout(previous)
  else owner.setAttribute("data-app-scrolling", "")
  timers.set(owner, window.setTimeout(() => {
    timers.delete(owner)
    owner.removeAttribute("data-app-scrolling")
  }, 700))
}

document.addEventListener("scroll", onScroll, { capture: true, passive: true })
if (import.meta.hot) import.meta.hot.dispose(() => document.removeEventListener("scroll", onScroll, true))
