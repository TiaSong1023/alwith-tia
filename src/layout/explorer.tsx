import { FileTree } from "@alwith/module-file-tree"
import { ask } from "@tauri-apps/plugin-dialog"
import { openPath, revealItemsInDir } from "@tauri-apps/plugin-opener"
import type { ReactNode } from "react"
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@nyssance/shadcn/vega/components/ui/dialog"
import { Button } from "@nyssance/shadcn/vega/components/ui/button"
import { Input } from "@nyssance/shadcn/vega/components/ui/input"
import { useState, useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"
import { useTheme } from "../theme"
import { reportError, type ProjectFiles } from "./project-files"

const labels = {
  files: "文件", filter: "搜索文件", empty: "空文件夹", loading: "加载中…", refresh: "刷新", newFile: "新建文件",
  newFolder: "新建文件夹", rename: "重命名", remove: "删除", copy: "复制", cut: "剪切", paste: "粘贴",
  hidden: "显示隐藏文件", openExternal: "使用默认应用打开"
}
const explorerLabels = {
  search: "搜索文件", collapse: "全部折叠", more: "更多操作", ignored: "显示已忽略的文件", newMarkdown: "新建 Markdown 文件",
  copyPath: "复制路径", copyRelativePath: "复制相对路径", moveTo: "移动到", reveal: "在文件夹中显示", importFiles: "导入文件",
  importFolder: "导入文件夹", open: "打开", previousMatch: "上一个", nextMatch: "下一个", closeSearch: "关闭搜索", explorer: "文件树"
}

export default function Explorer({ workspace: { editor, tree, tabs }, toggle, onFileOpened }: {
  workspace: ProjectFiles
  toggle: ReactNode
  onFileOpened: () => void
}) {
  const { i18n } = useTranslation()
  const zh = i18n.language.startsWith("zh")
  const [naming, setNaming] = useState<{ title: string; name: string; resolve: (name: string | null) => void }>()
  function finish(name: string | null) {
    naming?.resolve(name)
    setNaming(undefined)
  }
  const dark = useTheme() === "dark"
  const state = useSyncExternalStore(editor.subscribe, editor.getSnapshot)
  const tab = useSyncExternalStore(tabs.subscribe, tabs.getSnapshot)
  const active = state.documents.find(d => d.id === tab.activeId)
  const open = async (path: string, pin = false) => {
    await tabs.openFile(path, pin)
    onFileOpened()
  }
  return <>
    <FileTree controller={tree} isDark={dark} activePath={active?.path}
      explorerControl={toggle}
      labels={zh ? labels : undefined} explorerLabels={zh ? explorerLabels : undefined}
      onOpenFile={path => open(path)} onPinFile={path => open(path, true)}
      onOpenExternal={openPath} onCopyPath={path => navigator.clipboard.writeText(path)} onReveal={revealItemsInDir}
      requestName={(action, name) => new Promise(resolve => setNaming({
        title: zh ? { file: labels.newFile, directory: labels.newFolder, rename: labels.rename }[action]
                  : { file: "New file", directory: "New folder", rename: "Rename" }[action],
        name, resolve
      }))}
      confirmDelete={paths => ask(zh ? `确定删除以下项目？\n${paths.join("\n")}` : `Delete these items?\n${paths.join("\n")}`, { kind: "warning", okLabel: zh ? "删除" : "Delete" })}
      onError={reportError} />
    <Dialog open={!!naming} onOpenChange={value => { if (!value) finish(null) }}>
      <DialogContent className="sm:max-w-sm">
        <DialogTitle>{naming?.title}</DialogTitle>
        <form className="grid gap-4" onSubmit={event => {
          event.preventDefault()
          const name = String(new FormData(event.currentTarget).get("name") ?? "").trim()
          if (name) finish(name)
        }}>
          <Input autoFocus name="name" aria-label={naming?.title} defaultValue={naming?.name} required onFocus={e => e.target.select()} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => finish(null)}>{zh ? "取消" : "Cancel"}</Button>
            <Button type="submit">{zh ? "确定" : "OK"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>
}
