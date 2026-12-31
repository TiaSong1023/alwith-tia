import { Button } from "@nyssance/shadcn/vega/components/ui/button"
import { Maximize2, Minimize2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { PanelActions } from "./panels"

export function PanelZoomButton({ maximized, maximize }: Pick<PanelActions, "maximized" | "maximize">) {
  const { t } = useTranslation()
  if (!maximize) return null
  const label = t(maximized ? "restorePanel" : "maximizePanel")
  const Icon = maximized ? Minimize2 : Maximize2
  return <Button variant="ghost" size="icon-sm" className="panel-zoom aria-pressed:bg-muted"
    title={label} aria-label={label} aria-pressed={maximized} onClick={maximize}>
    <Icon />
  </Button>
}
