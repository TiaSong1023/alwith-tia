import { EditorWorkbench, ImagePreview, imagePreview, type PreviewProvider } from "@alwith/module-editor"
import { CodexMarkdownRenderer } from "@alwith/module-chat/markdown"
import { openPath, openUrl, revealItemsInDir } from "@tauri-apps/plugin-opener"
import { lazy, Suspense } from "react"
import { useTranslation } from "react-i18next"
import { useTheme } from "../theme"
import { type ProjectFiles, reportError } from "./project-files"

const CodeEditor = lazy(() => import("./code-editor"))
const labels = {
  source: "源码", viewMode: "查看方式", loading: "加载中…", tooLarge: "文件过大", openAnyway: "仍然打开",
  loadFailed: "文件加载失败", retry: "重试", empty: "从文件树打开文件", save: "保存", saveAs: "另存为",
  saving: "保存中…", close: "关闭", edit: "编辑", preview: "预览", reload: "重新加载",
  changed: "磁盘上的文件已更改", unsupported: "无法预览此文件", openExternal: "使用默认应用打开"
}
export default function Editor({ workspace: { root, editor } }: { workspace: ProjectFiles }) {
  const { t, i18n } = useTranslation()
  const zh = i18n.language.startsWith("zh")
  const theme = useTheme()
  const previews: PreviewProvider[] = [
    {
      id: "markdown",
      supports: doc => doc.kind === "text" && /\.(md|markdown|mdx)$/i.test(doc.path),
      render: doc => <div className="h-full overflow-auto p-5">
        <CodexMarkdownRenderer text={doc.text} host={{ theme, copyLabel: t("copy"), openLink: url => void openUrl(url).catch(reportError) }} />
      </div>
    },
    zh ? { ...imagePreview, render: doc => <ImagePreview document={doc} labels={{ failed: "图片加载失败", zoomIn: "放大", zoomOut: "缩小", resetZoom: "重置缩放" }} /> } : imagePreview
  ]
  return <EditorWorkbench controller={editor} rootPath={root} compactToolbar
    labels={zh ? labels : undefined} tabBar={() => null} actionsLabel={zh ? "更多操作" : "More actions"}
    previews={previews} onRevealPath={revealItemsInDir} onReveal={doc => revealItemsInDir(doc.path)}
    onCopyPath={doc => navigator.clipboard.writeText(doc.path)} onOpenExternal={doc => openPath(doc.path)}
    renderTextEditor={props => <Suspense fallback={t("loadingPanel")}><CodeEditor {...props} controller={editor} /></Suspense>}
    onError={reportError} />
}
