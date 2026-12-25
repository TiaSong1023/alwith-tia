import type { EditorOptions } from "@alwith/module-editor/core"
import { basename } from "@alwith/module-fs/core"
import { createProjectFiles, type ProjectFiles } from "./file-controllers"
export type { ProjectFiles } from "./file-controllers"
import { commands } from "@alwith/module-fs/commands"
import { createTauriAdapter } from "@alwith/module-fs/tauri"
import { chooseFolder } from "@alwith/module-desktop-shell/native"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { ask, message } from "@tauri-apps/plugin-dialog"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import i18n from "../i18n"

function describe(error: unknown) {
  return typeof error === "object" && error && "message" in error ? String(error.message) : String(error)
}
export function reportError(error: unknown) { toast.error(describe(error)) }
const zh = () => i18n.language.startsWith("zh")

const confirmClose: EditorOptions["confirmClose"] = async (doc, reason) => {
  const title = basename(doc.path)
  const cancel = zh() ? "取消" : "Cancel"
  const no = zh() ? "放弃更改" : "Discard"
  if (reason === "delete" || reason === "reload") {
    return await ask(zh() ? "放弃未保存的更改？" : "Discard unsaved changes?", {
      title, kind: "warning", okLabel: no, cancelLabel: cancel
    }) ? "discard" : "cancel"
  }
  const yes = zh() ? "保存" : "Save"
  const result = await message(zh() ? "是否保存对此文件的更改？" : "Save changes to this file?", {
    title, buttons: { yes, no, cancel }
  })
  if (result === yes || result === "Yes") return "save"
  if (result === no || result === "No") return "discard"
  return "cancel"
}

// Keep drafts when a pane closes or the conversation changes. Only the active project watches disk.
export function useProjectFiles(session: string | null, cwd: string | null, enabled: boolean) {
  const workspaces = useRef(new Map<string, ProjectFiles>())
  const [folders, setFolders] = useState(new Map<string, string>())
  const [selection, setSelection] = useState(0)
  const [ready, setReady] = useState<{ path: string; workspace?: ProjectFiles; error?: string }>()
  const path = session && (folders.get(session) ?? cwd)
  const choose = async () => {
    if (!session) return
    try {
      const folder = await chooseFolder(path)
      if (folder) {
        setReady(undefined)
        setSelection(value => value + 1)
        setFolders(prev => new Map(prev).set(session, folder))
      }
    } catch (error) { reportError(error) }
  }

  useEffect(() => {
    if (!path || !enabled) return
    let cancelled = false
    let stop: (() => void) | undefined
    let active: ProjectFiles | undefined
    const load = async () => {
      const root = await commands.workspaceOpen(path)
      if (cancelled) return
      const files = workspaces.current.get(root) ?? createProjectFiles(
        root, createTauriAdapter({ root }), confirmClose, reportError,
        paths => ask(zh() ? `替换 ${paths.length} 个同名项目？` : `Replace ${paths.length} existing items?`, { kind: "warning" })
      )
      workspaces.current.set(root, files)
      active = files
      setReady({ path, workspace: files })
      files.tree.setActive(true)
      await files.tree.refresh()
      if (cancelled) return
      const unwatch = await files.tree.fs.watch(root)
      if (cancelled) unwatch()
      else stop = unwatch
    }
    void load().catch(error => {
      if (cancelled) return
      if (active) reportError(error)
      else setReady({ path, error: describe(error) })
    })
    return () => { cancelled = true; stop?.(); active?.tree.setActive(false) }
  }, [path, enabled, selection])

  useEffect(() => {
    const cache = workspaces.current
    const win = getCurrentWindow()
    let closing = false
    const listener = win.onCloseRequested(async event => {
      if (![...cache.values()].some(w => w.editor.getSnapshot().documents.some(d => d.dirty))) return
      event.preventDefault()
      if (closing) return
      closing = true
      try {
        for (const w of cache.values()) if (!await w.editor.prepareShutdown()) return
        await win.destroy()
      } catch (error) { reportError(error) } finally { closing = false }
    })
    return () => {
      void listener.then(stop => stop()).catch(reportError)
      cache.forEach(files => files.dispose())
      cache.clear()
    }
  }, [])
  const current = path && ready?.path === path ? ready : undefined
  return { workspace: current?.workspace, error: current?.error, loading: !session || (!!path && !current), choose }
}
