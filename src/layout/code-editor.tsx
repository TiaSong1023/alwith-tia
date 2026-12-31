import { createMonacoEngine } from "@alwith/module-editor/monaco"
import type { EditorController, TextEditorProps } from "@alwith/module-editor"
import * as monaco from "monaco-editor"
import CssWorker from "monaco-editor/language/css/css.worker.js?worker"
import HtmlWorker from "monaco-editor/language/html/html.worker.js?worker"
import JsonWorker from "monaco-editor/language/json/json.worker.js?worker"
import TsWorker from "monaco-editor/language/typescript/ts.worker.js?worker"
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker"
import { useEffect, useState } from "react"
import { useTheme } from "../theme"

self.MonacoEnvironment = {
  getWorker(_id, label) {
    if (label === "json") return new JsonWorker()
    if (["css", "scss", "less"].includes(label)) return new CssWorker()
    if (["html", "handlebars", "razor"].includes(label)) return new HtmlWorker()
    if (label === "typescript" || label === "javascript") return new TsWorker()
    return new EditorWorker()
  }
}

export default function CodeEditor({ controller, ...props }: TextEditorProps & { controller: EditorController }) {
  const [engine, setEngine] = useState<ReturnType<typeof createMonacoEngine>>()
  const theme = useTheme()
  useEffect(() => {
    const instance = createMonacoEngine(monaco, controller)
    setEngine(instance)
    return () => instance.dispose()
  }, [controller])
  return engine ? <engine.Editor {...props} theme={theme} options={{
    scrollbar: {
      vertical: "visible", horizontal: "visible",
      verticalScrollbarSize: 14, horizontalScrollbarSize: 14,
      verticalSliderSize: 6, horizontalSliderSize: 6, useShadows: false
    }
  }} /> : null
}
