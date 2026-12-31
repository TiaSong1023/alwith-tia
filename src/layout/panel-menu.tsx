import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@nyssance/shadcn/vega/components/ui/dropdown-menu"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { ToolPanel } from "./panel-layout"
import { panelTools, toolIds } from "./panel-tools"

export function PanelMenu({ hidden, onOpen }: { hidden: ToolPanel[]; onOpen: (id: ToolPanel) => void }) {
  const { t } = useTranslation()
  const visible = toolIds.filter(id => !hidden.includes(id))
  if (!visible.length) return null
  return <div className="panel-actions panel-switcher">
    <DropdownMenu>
      <DropdownMenuTrigger title={t("moreActions")} aria-label={t("moreActions")}>
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max min-w-36" aria-label={t("panels")}>
        {visible.map(id => {
          const { icon: Icon, action } = panelTools[id]
          return <DropdownMenuItem key={id} onClick={() => onOpen(id)}>
            <Icon aria-hidden="true" />{t(action)}
          </DropdownMenuItem>
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
}
