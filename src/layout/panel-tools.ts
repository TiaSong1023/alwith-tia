import { FolderTree, Globe, Smartphone, type LucideIcon } from "lucide-react"
import { browserAvailable } from "../features/browser/availability"
import type { ToolPanel } from "./panel-layout"

// Both the menu and the settings list follow this order.
export const panelTools = {
  browser: { icon: Globe, label: "browserName", action: "browserName" },
  device: { icon: Smartphone, label: "simulator", action: "simulator" },
  files: { icon: FolderTree, label: "panelSettings.files", action: "openTree" }
} as const satisfies Record<ToolPanel, { icon: LucideIcon; label: string; action: string }>

export const toolIds = (Object.keys(panelTools) as ToolPanel[]).filter(id => id !== "browser" || browserAvailable)
