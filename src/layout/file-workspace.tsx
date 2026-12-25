import { FileText, FolderTree, Maximize2, Minimize2, X } from "lucide-react"
import { Allotment, LayoutPriority } from "allotment"
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"
import { TabActionButton } from "@alwith/module-tabs/react"
import { FileTabs } from "@alwith/module-editor/tabs"
import { NewTabPage } from "@alwith/module-editor"
import { FileVisualIcon, getFileVisual } from "@alwith/module-file-tree"
import { basename } from "@alwith/module-fs/core"
import { openDesktopGuide } from "@alwith/module-desktop-shell/native"
import { revealItemsInDir } from "@tauri-apps/plugin-opener"

import app from "../../alwith.app.json"
import { useTheme } from "../theme"
import type { PanelActions } from "./panels"
import { reportError, type ProjectFiles } from "./project-files"
import Editor from "./editor"
import Explorer from "./explorer"

const treeKey = app.identifier + ".fileTree"
const initialWidth = 240
const minWidth = 200
const splitWidth = 230 + minWidth

export default function FileWorkspace({ workspace, actions, treeRequest }: {
  workspace: ProjectFiles
  actions: PanelActions
  treeRequest?: { revealTree?: boolean }
}) {
  const { t, i18n } = useTranslation()
  const zh = i18n.language.startsWith("zh")
  const dark = useTheme() === "dark"
  const prefix = useId()
  const { tabs, editor } = workspace
  const state = useSyncExternalStore(tabs.subscribe, tabs.getSnapshot)
  const active = state.tabs.find(tab => tab.id === state.activeId)
  const [treeVisible, setTreeVisible] = useState(() => localStorage.getItem(treeKey + ".hidden") !== "true")
  const [width, setWidth] = useState(() => Math.max(minWidth, Number(localStorage.getItem(treeKey + ".width")) || initialWidth))
  // Below the combined minima, switch between the tree and the editor. A narrow
  // window must not overwrite the user's normal file tree preference.
  const host = useRef<HTMLElement>(null)
  const [compact, setCompact] = useState(false)
  const [browse, setBrowse] = useState(false)
  const visible = compact ? browse : treeVisible
  useLayoutEffect(() => {
    if (!treeRequest || !host.current) return
    if (host.current.clientWidth < splitWidth) setBrowse(true)
    else setTreeVisible(true)
  }, [treeRequest])
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setCompact(entry.contentRect.width < splitWidth)
    })
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    localStorage.setItem(treeKey + ".hidden", String(!treeVisible))
    localStorage.setItem(treeKey + ".width", String(width))
  }, [treeVisible, width])
  const zoomLabel = t(actions.maximized ? "restorePanel" : "maximizePanel")
  const Zoom = actions.maximized ? Minimize2 : Maximize2
  const toggle = <TabActionButton aria-label={t(visible ? "hideTree" : "showTree")}
    title={t(visible ? "hideTree" : "showTree")} onClick={() => compact ? setBrowse(!browse) : setTreeVisible(!treeVisible)}>
    <FolderTree className="size-4" />
  </TabActionButton>

  return <aside ref={host} className="file-workspace-panel" aria-label={t("workspace")}>
    <Allotment proportionalLayout={false} onDragEnd={sizes => {
      if (!compact && sizes[1] >= minWidth) setWidth(Math.round(sizes[1]))
    }}>
      <Allotment.Pane visible={!compact || !browse} minSize={230} priority={LayoutPriority.High}>
        <div className="workspace-editor-column">
          <div className="workspace-tab-host alwith-editor">
            <FileTabs prefix={prefix} editor={editor} workspace={tabs} onError={reportError}
              labels={{
                newTab: t("newTab"), close: zh ? "关闭" : "Close", closeOthers: zh ? "关闭其他标签页" : "Close others",
                closeRight: zh ? "关闭右侧标签页" : "Close to the right", closeSaved: zh ? "关闭已保存的标签页" : "Close saved",
                closeAll: zh ? "关闭全部标签页" : "Close all", copyPath: zh ? "复制路径" : "Copy path",
                reveal: zh ? "在文件夹中显示" : "Reveal in folder"
              }}
              newTabIcon={<FileText />} renderFileIcon={doc => <FileVisualIcon icon={getFileVisual(basename(doc.path), dark)} />}
              onCopyPath={doc => navigator.clipboard.writeText(doc.path)} onReveal={doc => revealItemsInDir(doc.path)}
              trailing={<>
                {actions.maximize && <TabActionButton aria-label={zoomLabel} title={zoomLabel} onClick={actions.maximize}><Zoom className="size-4" /></TabActionButton>}
                <TabActionButton aria-label={t("closeWorkspace")} title={t("closeWorkspace")} onClick={actions.close}><X className="size-4" /></TabActionButton>
                {!visible && toggle}
              </>} />
          </div>
          <div className="file-workspace-editor">
            {active?.kind === "file" ? <Editor workspace={workspace} /> :
              <div className="alwith-editor workspace-new-tab-panel">
                <NewTabPage title={zh ? `了解 ${app.productName}` : `Explore ${app.productName}`} link={t("userGuide")}
                  onTutorial={() => void openDesktopGuide(t("userGuide")).catch(reportError)} />
              </div>}
          </div>
        </div>
      </Allotment.Pane>
      <Allotment.Pane minSize={minWidth} preferredSize={width} priority={LayoutPriority.Low} visible={visible}>
        <div className="file-workspace-tree" inert={!visible}>
          <Explorer workspace={workspace} onFileOpened={() => setBrowse(false)} toggle={visible ? toggle : null} />
        </div>
      </Allotment.Pane>
    </Allotment>
  </aside>
}
