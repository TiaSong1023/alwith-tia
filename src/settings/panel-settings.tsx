import { SettingGroup, SettingLabel, SettingRow } from "@alwith/module-desktop-shell/settings"
import { Switch } from "@nyssance/shadcn/vega/components/ui/switch"
import { useTranslation } from "react-i18next"
import { savePanelPreferences, usePanelPreferences, type PanelPreferences } from "../layout/panel-preferences"
import { panelTools, toolIds } from "../layout/panel-tools"

export function PanelSettings({ onError }: { onError: (message: string | null) => void }) {
  const { t } = useTranslation()
  const prefs = usePanelPreferences()
  function save(next: PanelPreferences) {
    try {
      savePanelPreferences(next)
      onError(null)
    } catch {
      onError(t("panelSettings.failed"))
    }
  }

  return <>
    <SettingGroup>
      <SettingRow title={t("panelSettings.restore")} desc={t("panelSettings.restoreHint")} aligned>
        <Switch aria-label={t("panelSettings.restore")} checked={prefs.restore}
          onCheckedChange={restore => save({ ...prefs, restore })} />
      </SettingRow>
    </SettingGroup>
    <div className="mt-4">
      <SettingLabel>{t("panelSettings.toolbar")}</SettingLabel>
      <p className="text-muted-foreground -mt-2 mb-1 text-xs leading-5">{t("panelSettings.toolbarHint")}</p>
      <SettingGroup>
        {toolIds.map(id => {
          const { icon: Icon, label } = panelTools[id]
          return <div className="settings-row" key={id}>
            <label className="flex items-center gap-2 text-sm" htmlFor={`panel-tool-${id}`}>
              <Icon size={16} aria-hidden="true" />{t(label)}
            </label>
            <Switch id={`panel-tool-${id}`} aria-label={t(label)} checked={!prefs.hidden.includes(id)}
              onCheckedChange={visible => save({
                ...prefs, hidden: visible ? prefs.hidden.filter(tool => tool !== id) : [...prefs.hidden, id]
              })} />
          </div>
        })}
      </SettingGroup>
    </div>
  </>
}
