import { DesktopStatusBar, useDesktopCanvas, type DesktopPane } from "@alwith/module-desktop-shell/react"
import { Popover } from "@base-ui/react/popover"
import { X } from "lucide-react"
import { Activity, lazy, Suspense, type MouseEvent, type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { closePanel, enlarge, openPanel, paneWidth, panelIds, panels, shrink, swapSplit, type PanelId, type ToolPanel } from "./panel-layout"
import { initialPanels, rememberPanels, usePanelPreferences } from "./panel-preferences"
import { PanelMenu } from "./panel-menu"
import { PanelDivider } from "./panel-divider"
import { PanelZoomButton } from "./panel-zoom-button"
import { OverviewDrag } from "./overview-drag"
import { useProjectFiles } from "./project-files"
import { browserAvailable } from "../features/browser/availability"
import { usePreviewRequest } from "../features/browser/preview-request"
import { useClient } from "../client"

const Browser = lazy(async () => ({ default: (await import("../features/browser/browser-workspace")).BrowserWorkspace }))
const FileWorkspace = lazy(() => import("./file-workspace"))
const Simulator = lazy(() => import("./simulator"))

export type PanelActions = {
  maximized: boolean
  maximize?: (event?: MouseEvent<HTMLButtonElement>) => void
  close: () => void
}

export function PanelButtons({ maximized, maximize, close }: PanelActions) {
  const { t } = useTranslation()
  return <div className="panel-actions">
    <PanelZoomButton maximized={maximized} maximize={maximize} />
    <button title={t("closePanel")} aria-label={t("closePanel")} onClick={close}><X /></button>
  </div>
}

// Navigate after Atlas has measured the newly opened region, once per user action.
function FocusPanel({ target }: { target: { id: PanelId } | null }) {
  const canvas = useDesktopCanvas()
  const handled = useRef<typeof target>(null)
  useEffect(() => {
    if (!canvas || !target || handled.current === target) return
    handled.current = target
    canvas.navigate(target.id)
  }, [canvas, target])
  return null
}

export function usePanels(sessionId: string | null, cwd: string | null, setScreen: (screen: "main" | "leading") => void) {
  const { t } = useTranslation()
  const { restore, hidden } = usePanelPreferences()
  const [layout, setLayout] = useState(() => {
    const saved = initialPanels(restore)
    return !browserAvailable && panels(saved).includes("browser") ? closePanel(saved, "browser") : saved
  })
  const [fraction, resize] = useState(0.5)
  const [target, focus] = useState<{ id: PanelId; revealTree?: boolean } | null>(null)
  const [choosing, chooseSide] = useState<{ id: PanelId; anchor: HTMLButtonElement } | null>(null)
  const open = panels(layout)
  const [deviceReady, setDeviceReady] = useState(open.includes("device"))
  const filesOpen = open.includes("files")
  const project = useProjectFiles(sessionId, cwd, filesOpen)
  const labels = { chat: t("chat"), files: t("workspace"), device: t("simulator"), browser: t("browserName") }
  const [browserReady, setBrowserReady] = useState(open.includes("browser"))
  const [links, setLinks] = useState<{ id: string; url: string }[]>([])
  const sessions = useClient(state => state.sessionList)
  const consumeLinks = useCallback((ids: readonly string[]) => {
    setLinks(queue => queue.filter(link => !ids.includes(link.id)))
  }, [])
  const split = layout.first.length === 2
  useEffect(() => {
    rememberPanels(layout, restore)
  }, [layout, restore])

  const show = useCallback((id: PanelId, revealTree = false) => {
    setLayout(prev => openPanel(prev, id))
    if (id === "device") setDeviceReady(true)
    if (id === "browser") setBrowserReady(true)
    setScreen("main")
    focus({ id, revealTree })
  }, [setScreen])
  const showBrowser = useCallback(() => show("browser"), [show])
  const request = usePreviewRequest(browserAvailable, showBrowser)
  useEffect(() => {
    if (!browserAvailable) return
    function openLink(event: Event) {
      const url = (event as CustomEvent<string>).detail
      if (!URL.canParse(url) || !/^https?:$/i.test(new URL(url).protocol)) return
      setLinks(queue => [...queue, { id: crypto.randomUUID(), url }])
      showBrowser()
    }
    window.addEventListener("workspace:open-url", openLink)
    return () => window.removeEventListener("workspace:open-url", openLink)
  }, [showBrowser])
  const onAttached = useEffectEvent((event: Event) => {
    if ((event as CustomEvent<string>).detail === sessionId) show("device")
  })
  useEffect(() => {
    window.addEventListener("workspace:device-attached", onAttached)
    return () => window.removeEventListener("workspace:device-attached", onAttached)
  }, [])

  function moveOut(id: PanelId, focusAfterMove: PanelId = id) {
    setLayout(prev => enlarge(prev, id))
    resize(0.5)
    focus({ id: focusAfterMove })
  }
  function moveIn(id: PanelId, side?: 0 | 1) {
    chooseSide(null)
    setLayout(prev => shrink(prev, id, side))
    focus({ id })
  }
  function close(id: ToolPanel) {
    const position = layout.full.indexOf(id)
    const next = closePanel(layout, id)
    setLayout(next)
    if (position < 0) resize(0.5)
    focus({ id: next.full[position] ?? next.full[position - 1] ?? next.first[0] })
  }
  function zoom(id: PanelId): PanelActions["maximize"] {
    if (!layout.full.includes(id)) return split ? () => moveOut(id) : undefined
    if (!split) return () => moveIn(id)
    return event => {
      const anchor = event?.currentTarget ?? document.activeElement
      if (anchor instanceof HTMLButtonElement) {
        chooseSide(current => current?.anchor === anchor ? null : { id, anchor })
      }
    }
  }
  const chatZoom = zoom("chat")
  const chatFull = layout.full.includes("chat")
  const toolbar = <PanelMenu hidden={hidden} onOpen={id => show(id, id === "files")} />
  function renderTool(id: ToolPanel) {
    const controls: PanelActions = {
      maximized: layout.full.includes(id), maximize: zoom(id), close: () => close(id)
    }
    const fallback = <div className="panel-empty">{t("loadingPanel")}</div>
    if (id === "browser") return browserReady && <Suspense fallback={fallback}>
      <Browser active={open.includes(id)} actions={controls} request={request}
        chatLinks={links} onConsumeChatLinks={consumeLinks}
        sessionTitles={Object.fromEntries(sessions.map(row => [row.sessionId, row.title]))} />
    </Suspense>
    if (id === "device") return deviceReady && <Activity mode={open.includes(id) ? "visible" : "hidden"}>
      <Suspense fallback={fallback}><Simulator sessionId={sessionId} actions={controls} /></Suspense>
    </Activity>
    // The project controller owns tabs, edits and tree state. Allotment needs a fresh
    // view on reopen because its layout effect disposes the splitter on hide.
    return filesOpen && <Suspense fallback={fallback}>
      {project.workspace ? <FileWorkspace workspace={project.workspace} actions={controls}
          treeRequest={target?.revealTree ? target : undefined} />
        : <div className="file-panel">
            <PanelButtons {...controls} />
            <div className="panel-empty">
              {project.error || (project.loading ? t("loadingPanel") : t("selectFolder"))}
              {!project.loading && <button onClick={project.choose}>{t("openFolder")}</button>}
            </div>
          </div>}
    </Suspense>
  }
  function buildPanes(chat: ReactNode): DesktopPane[] {
    // Keep each tool keyed by identity through page changes, including when hidden.
    return [...open, ...panelIds.filter(id => !open.includes(id))].map(id => ({
      id, title: labels[id], hidden: !open.includes(id),
      movable: split && layout.first.includes(id),
      min: 1,
      width: (budget, viewport) => paneWidth(layout, id, fraction, budget, viewport),
      // Pushing the divider keeps the left pane in view. Maximize follows the chosen pane.
      accessories: split && id === layout.first[0] && <PanelDivider first={layout.first} fraction={fraction}
        resize={resize} move={() => moveOut(layout.first[1], id)} />,
      children: id === "chat" ? chat : renderTool(id)
    }))
  }
  const statusBar = <>
    <DesktopStatusBar />
    <OverviewDrag layout={layout} onDrop={setLayout} />
    <FocusPanel target={target} />
    {choosing && split && layout.full.includes(choosing.id) &&
      <Popover.Root open modal={false} onOpenChange={(open, details) => {
        if (open) return
        // Let the original button handle a second press as a toggle.
        if (details.event.target instanceof Node && choosing.anchor.contains(details.event.target)) return
        chooseSide(null)
      }}>
        <Popover.Portal>
          <Popover.Positioner anchor={choosing.anchor} side="bottom" align="end" sideOffset={6}
            collisionPadding={8} className="z-50">
            <Popover.Popup className="swap-popover rounded-xl border bg-popover text-popover-foreground shadow-lg">
              <Popover.Title>{t("chooseSwapTarget")}</Popover.Title>
              <div className="swap-choices">
                {layout.first.map((id, index) => <button key={id} type="button"
                  data-target={id}
                  aria-label={t("swapWith", { side: t(index === 0 ? "leftSide" : "rightSide"), panel: labels[id] })}
                  onClick={() => moveIn(choosing.id, index === 0 ? 0 : 1)}>
                  <svg width="18" height="15" viewBox="0 0 20 16" aria-hidden="true">
                    <rect x="1.5" y="1.5" width="17" height="13" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.55" />
                    <rect x={index === 0 ? 3.5 : 10.5} y="3.5" width="6" height="9" rx=".9" fill="currentColor" />
                  </svg>
                  {labels[id]}
                </button>)}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>}
  </>
  return {
    toolbar, showBrowser, panes: buildPanes, statusBar, paneOrder: layout.first,
    chatAction: chatZoom && <div className="panel-actions"><PanelZoomButton maximized={chatFull} maximize={chatZoom} /></div>,
    onPaneOrderChange: (order: string[]) => setLayout(prev =>
      order[0] === prev.first[1] && order[1] === prev.first[0] ? swapSplit(prev) : prev)
  }
}
