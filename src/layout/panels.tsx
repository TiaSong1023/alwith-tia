import { DesktopStatusBar, useDesktopCanvas, type DesktopPane } from "@alwith/module-desktop-shell/react"
import { FolderTree, Maximize2, MessageSquare, Minimize2, Smartphone, X } from "lucide-react"
import { Activity, lazy, Suspense, type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import app from "../../alwith.app.json"
import { Dialog, DialogContent, DialogTitle } from "@nyssance/shadcn/vega/components/ui/dialog"
import { closePanel, enlarge, openPanel, paneWidth, panelIds, panels, readLayout, shrink, swapSplit, type PanelId, type ToolPanel } from "./panel-layout"
import { PanelDivider } from "./panel-divider"
import { OverviewDrag } from "./overview-drag"
import { useProjectFiles } from "./project-files"

const FileWorkspace = lazy(() => import("./file-workspace"))
const Simulator = lazy(() => import("./simulator"))
const key = app.identifier + ".panels"

export type PanelActions = {
  maximized: boolean
  maximize?: () => void
  close: () => void
}

export function PanelButtons({ maximized, maximize, close }: PanelActions) {
  const { t } = useTranslation()
  const Zoom = maximized ? Minimize2 : Maximize2
  const label = t(maximized ? "restorePanel" : "maximizePanel")
  return <div className="panel-actions">
    {maximize && <button title={label} aria-label={label} onClick={maximize}><Zoom /></button>}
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
  const [layout, setLayout] = useState(() => readLayout(localStorage.getItem(key)))
  const [fraction, resize] = useState(0.5)
  const [target, focus] = useState<{ id: PanelId; revealTree?: boolean } | null>(null)
  const [choosing, chooseSide] = useState<PanelId | null>(null)
  const open = panels(layout)
  const [deviceReady, setDeviceReady] = useState(open.includes("device"))
  const filesOpen = open.includes("files")
  const project = useProjectFiles(sessionId, cwd, filesOpen)
  const labels = { chat: t("chat"), files: t("workspace"), device: t("simulator") }
  const split = layout.first.length === 2
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify({ open: panels(layout).filter(id => id !== "chat") }))
  }, [layout])

  function show(id: PanelId, revealTree = false) {
    setLayout(prev => openPanel(prev, id))
    if (id === "device") setDeviceReady(true)
    setScreen("main")
    focus({ id, revealTree })
  }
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
    if (split && side === undefined) {
      chooseSide(id)
      return
    }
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
  function zoom(id: PanelId) {
    return layout.full.includes(id) ? () => moveIn(id) : split ? () => moveOut(id) : undefined
  }
  const chatZoom = zoom("chat")
  const chatFull = layout.full.includes("chat")
  const chatLabel = t(chatFull ? "restorePanel" : "maximizePanel")
  const Zoom = chatFull ? Minimize2 : Maximize2
  const toolbar = (
    <div role="toolbar" aria-label={t("panels")} className="panel-actions panel-switcher">
      <button title={labels.chat} aria-label={labels.chat} onClick={() => show("chat")}><MessageSquare /></button>
      <button title={labels.device} aria-label={labels.device} aria-pressed={open.includes("device")} onClick={() => show("device")}><Smartphone /></button>
      <button title={t("openTree")} aria-label={t("openTree")} onClick={() => show("files", true)}>
        <FolderTree />
      </button>
    </div>
  )
  function renderTool(id: ToolPanel) {
    const controls: PanelActions = {
      maximized: layout.full.includes(id), maximize: zoom(id), close: () => close(id)
    }
    const fallback = <div className="panel-empty">{t("loadingPanel")}</div>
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
    <Dialog open={choosing !== null} onOpenChange={value => { if (!value) chooseSide(null) }}>
      <DialogContent className="max-w-sm">
        <DialogTitle>{t("swapIntoFirst", { panel: choosing && labels[choosing] })}</DialogTitle>
        <div className="swap-choices">
          {layout.first.map((id, index) => <button key={id} onClick={() => choosing && moveIn(choosing, index === 0 ? 0 : 1)}>
            <span>{t(index === 0 ? "leftSide" : "rightSide")}</span>
            {t("swapWith", { panel: labels[id] })}
          </button>)}
        </div>
      </DialogContent>
    </Dialog>
  </>
  return {
    toolbar, panes: buildPanes, statusBar, paneOrder: layout.first,
    chatAction: chatZoom && <div className="panel-actions"><button title={chatLabel} aria-label={chatLabel} onClick={chatZoom}><Zoom /></button></div>,
    onPaneOrderChange: (order: string[]) => setLayout(prev =>
      order[0] === prev.first[1] && order[1] === prev.first[0] ? swapSplit(prev) : prev)
  }
}
