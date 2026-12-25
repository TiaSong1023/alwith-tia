import { createFileTabs } from "@alwith/module-editor/tabs/core"
import { createEditorController, type EditorOptions } from "@alwith/module-editor/core"
import { createFileTreeController } from "@alwith/module-file-tree/core"
import { createFileSystem, type FsAdapter } from "@alwith/module-fs/core"

export function createProjectFiles(
  root: string,
  adapter: FsAdapter,
  confirm: EditorOptions["confirmClose"],
  reportError: (error: unknown) => void,
  confirmReplace: (paths: readonly string[]) => Promise<boolean>
) {
  const fs = createFileSystem({ adapter, reportError })
  const editor = createEditorController({ fs, confirmClose: confirm, reportError })
  const tabs = createFileTabs(editor)
  const tree = createFileTreeController({
    root, fs, reportError,
    confirmReplace
  })
  return { root, tree, editor, tabs, dispose() { tree.dispose(); tabs.dispose(); editor.dispose() } }
}
export type ProjectFiles = ReturnType<typeof createProjectFiles>
