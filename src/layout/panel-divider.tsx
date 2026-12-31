import { useDesktopCanvas } from "@alwith/module-desktop-shell/react"
import { useEffect, useRef, useState, type PointerEvent } from "react"
import { useTranslation } from "react-i18next"
import { dividerAt, type PanelId } from "./panel-layout"
import { createPushTimeline } from "./push-progress"
import { useKittyTheme } from "../kitty-theme"

type Props = {
  first: PanelId[]
  fraction: number
  resize: (fraction: number) => void
  move: () => void
}

export function PanelDivider({ first, fraction, resize, move }: Props) {
  const { t } = useTranslation()
  const { icon } = useKittyTheme()
  const budget = useDesktopCanvas()?.budget ?? 0
  const stop = useRef<(() => void) | null>(null)
  const [drag, setDrag] = useState<ReturnType<typeof dividerAt> | null>(null)
  const { min, max, width } = dividerAt(budget, fraction * budget)
  useEffect(() => () => stop.current?.(), [budget, first])
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !budget || stop.current) return
    event.preventDefault()
    const { pointerId, clientX: startX } = event
    const bounds = event.currentTarget.getBoundingClientRect()
    const origin = bounds.left + bounds.width / 2 - width
    const controller = new AbortController()
    const timeline = createPushTimeline(event.currentTarget)
    const options = { signal: controller.signal }
    function end(commit = false) {
      controller.abort()
      timeline.finish(commit)
      stop.current = null
      setDrag(null)
    }
    function cancel() {
      resize(fraction)
      end()
    }
    function update(e: globalThis.PointerEvent) {
      // Keep the grab offset while resizing, but use the pointer itself for the drop zone.
      const position = dividerAt(budget, width + (e.clientX - startX), e.clientX - origin)
      const inside = e.clientY >= bounds.top && e.clientY <= bounds.bottom && e.clientX <= origin + budget
      if (!inside) {
        position.armed = false
        position.progress = 0
      }
      timeline.sample(inside && position.mask ? position.progress : null)
      setDrag(position)
      resize(position.width / budget)
      return position
    }
    stop.current = end
    setDrag(dividerAt(budget, width))
    window.addEventListener("pointermove", e => { if (e.pointerId === pointerId) update(e) }, options)
    window.addEventListener("pointerup", e => {
      if (e.pointerId !== pointerId) return
      const { armed } = update(e)
      end(armed)
      if (armed) move()
    }, options)
    window.addEventListener("pointercancel", e => { if (e.pointerId === pointerId) cancel() }, options)
    window.addEventListener("blur", cancel, options)
    window.addEventListener("keydown", e => { if (e.key === "Escape") cancel() }, options)
    if (event.nativeEvent.isTrusted) {
      event.currentTarget.setPointerCapture(pointerId)
    }
  }
  return <>
    <div role="separator" tabIndex={0} aria-orientation="vertical" aria-label={t("resizePanels")}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
      className="panel-divider" data-no-drag data-active={!!drag} onPointerDown={start}
      onDoubleClick={() => resize(0.5)}
      onKeyDown={event => {
        const x = { ArrowLeft: width - 16, ArrowRight: width + 16, Home: min, End: max }[event.key]
        if (x === undefined || !budget) return
        event.preventDefault()
        resize(dividerAt(budget, x).width / budget)
      }} />
    {!!drag?.mask && <div className="panel-move-mask" data-armed={drag.armed}
      style={{ width: drag.mask, left: `calc(100% + ${drag.mask}px)` }}>
      <div className="push-hint">
        <img src={icon} alt="" draggable={false} />
        <span>{t(drag.armed ? "kitty.release" : "moveNext")}</span>
      </div>
    </div>}
  </>
}
