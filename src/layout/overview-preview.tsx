import { LockKeyhole, MessageSquare } from "lucide-react"
import { Fragment, useLayoutEffect, useRef } from "react"
import { Trans, useTranslation } from "react-i18next"
import { overviewDrop, type Layout, type PanelId } from "./panel-layout"
import { panelDestination, swapRow, type Box, type Drop, type Slot } from "./overview-placement"
import { panelTools } from "./panel-tools"

export type OverviewPreview = {
  source: PanelId
  slots: Slot[]
  leading?: Box
  overLeading?: boolean
  canSplit: boolean
  drop?: Drop
  selected: boolean
  rtl: boolean
}

export type Placement = Pick<OverviewPreview, "source" | "rtl">

const panelLabels = { browser: "browserName", device: "simulator", files: "workspace", chat: "chat" } as const

function Heading({ source, rtl, destination, selected }: Placement & { destination?: Layout; selected?: boolean }) {
  const { t, i18n } = useTranslation()
  const position = destination && panelDestination(destination, source, rtl)
  const key = position ? `overviewMove.${position.side ?? "wholeScreen"}`
    : selected ? "overviewMove.choose" : "overviewMove.moving"
  const screen = position?.screen
  const n = screen && i18n.language.startsWith("zh") ? ["一", "二", "三", "四"][screen - 1] ?? screen : screen
  return <strong><Trans i18nKey={key}
    values={{ panel: t(panelLabels[source]), n }}
    components={{ moving: <span data-moving="true" /> }} /></strong>
}

function PanelIcon({ id }: { id: PanelId }) {
  const Icon = id === "chat" ? MessageSquare : panelTools[id].icon
  return <Icon size={16} aria-hidden="true" />
}

function screens(layout: Layout) {
  return [layout.first, ...layout.full.map(id => [id])]
}

// A paired first page gets one caption centered under both panes, even when
// their widths differ. Measure the regions, never the animated content.
function Captions({ layout, source }: { layout: Layout; source?: PanelId }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const layer = ref.current!
    const track = layer.parentElement?.querySelector(".main-screen-track")
    if (!track) return
    const groups = screens(layout).map(group => group.map(id => track.querySelector(`[data-screen-panel="${id}"]`)))
    const align = () => {
      groups.forEach((group, index) => {
        const panels = group.flatMap(node => node ? [node.getBoundingClientRect()] : [])
        if (!panels.length) return
        const left = Math.min(...panels.map(box => box.left))
        const right = Math.max(...panels.map(box => box.right))
        const caption = layer.children[index] as HTMLElement
        caption.style.left = (left + right) / 2 + "px"
        caption.style.top = panels[0].bottom + 12 + "px"
      })
    }
    const observer = new MutationObserver(align)
    observer.observe(track, { attributes: true, attributeFilter: ["style"] })
    align()
    return () => observer.disconnect()
  }, [layout])
  return <div ref={ref} className="overview-captions" aria-hidden="true">
    {screens(layout).map((group, i) => <span key={group[0]} data-moving={source && group.includes(source)}>{t("overviewMove.screen", { n: i + 1 })}</span>)}
  </div>
}

type Choice = "swap" | "start" | "end"

function LayoutIcon({ choice, right }: { choice: Choice; right: boolean }) {
  return <svg viewBox="0 0 40 30" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <rect x="1.5" y="1.5" width="37" height="27" rx="4.5" />
    {choice === "swap" ? <>
      <rect x="5" y="5" width="30" height="20" rx="2" fill="currentColor" stroke="none" />
      <path d="M12 12h16l-3.4-3.2M28 18H12l3.4 3.2" stroke="var(--background)" strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </> : <rect x={right ? 21 : 5} y="5" width="14" height="20" rx="2" fill="currentColor" stroke="none" />}
  </svg>
}

function LayoutOptions({ preview }: { preview: OverviewPreview }) {
  const { t } = useTranslation()
  const { slots, drop, selected, rtl, canSplit } = preview
  const first = slots[0]
  const overFirst = drop?.target === first.id
  if (!canSplit || (!selected && !overFirst)) return null
  const active = !overFirst ? undefined : drop.side === undefined ? "swap" : drop.side === 0 ? "start" : "end"
  return <div className="overview-options" role="group" aria-label={t("overviewMove.options")}
    style={{ ...first.box, gridTemplateRows: (swapRow * 100) + "% 1fr" }}>
    {(["swap", "start", "end"] as const).map(choice => {
      const right = (choice === "end") !== rtl
      const text = choice === "swap" ? "overviewMove.whole" : right ? "overviewMove.splitRight" : "overviewMove.splitLeft"
      return <button key={choice} type="button" data-choice={choice} data-active={active === choice} tabIndex={selected ? 0 : -1}>
        <LayoutIcon choice={choice} right={right} />{t(text)}
      </button>
    })}
  </div>
}

function OverviewFootnote({ preview }: { preview?: OverviewPreview }) {
  const { t } = useTranslation()
  const hints = !preview ? ["arrange", "open"]
    : preview.selected ? ["placeTarget", "cancel"]
    : [preview.drop ? "release" : "drag", "cancel"]
  return <div className="overview-footnote">
    {hints.map((hint, index) => {
      const label = <Trans t={t} i18nKey={`overviewMove.${hint}`} />
      return <Fragment key={hint}>
        {index > 0 && <span className="overview-hint-divider" aria-hidden="true" />}
        {hint === "cancel" && preview?.selected
          ? <button type="button" className="overview-cancel" aria-keyshortcuts="Escape">{label}</button>
          : <span>{label}</span>}
      </Fragment>
    })}
  </div>
}

export function Preview({ layout, preview }: { layout: Layout; preview: OverviewPreview }) {
  const { t } = useTranslation()
  const { source, slots, leading, overLeading, canSplit, drop, selected, rtl } = preview
  const panel = t(panelLabels[source])
  const first = slots[0]
  const choosing = selected && canSplit
  const destination = drop && overviewDrop(layout, source, drop.target, drop.side)
  return <>
    <Captions layout={layout} source={source} />
    <div className="overview-motion" data-selected={selected} data-over-leading={overLeading} dir={rtl ? "rtl" : "ltr"}>
      {leading && overLeading && <div className="overview-fixed-hint" role="status"
        style={{ left: leading.left, top: leading.top, width: leading.width, height: leading.height }}>
        <span><LockKeyhole size={15} aria-hidden="true" />{t("overviewMove.fixed")}</span>
      </div>}
      <div className="overview-readout" role="status">
        <Heading source={source} rtl={rtl} destination={destination} selected={selected} />
        {!drop && <div className="overview-summary">
          {choosing ? <>
            <span className="overview-from"><PanelIcon id={source} />{panel}</span>
            <span aria-hidden="true">→</span><PanelIcon id={first.id} />{t("overviewMove.screen", { n: 1 })}
          </> : t(canSplit ? "overviewMove.guide" : "overviewMove.exchange")}
        </div>}
      </div>
      {slots.map(({ id, box }) => {
        const mark = id === source ? "source" : id === drop?.target && !(canSplit && id === first.id) ? "over" : undefined
        return mark && <div key={id} className="overview-outline" style={box} data-drop={mark} />
      })}
      <LayoutOptions preview={preview} />
      {!selected && <div className="overview-carry"><PanelIcon id={source} />{panel}</div>}
      <OverviewFootnote preview={preview} />
    </div>
  </>
}

export function OverviewHint({ layout, placement }: { layout: Layout; placement?: Placement }) {
  return <>
    <Captions layout={layout} />
    {placement && <div className="overview-readout" role="status">
      <Heading {...placement} destination={layout} />
    </div>}
    <OverviewFootnote />
  </>
}
