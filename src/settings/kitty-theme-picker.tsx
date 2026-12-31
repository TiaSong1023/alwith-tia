import { SettingRow } from "@alwith/module-desktop-shell/settings"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@nyssance/shadcn/vega/components/ui/select"
import { CalendarHeart } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { swatches, type Accent, type Appearance } from "../appearance"
import { selectAppearance, themeIcons, useKittyTheme } from "../kitty-theme"
import { themeIds } from "../seasonal-theme"

const colors: Accent[] = [...Object.keys(swatches) as (keyof typeof swatches)[], "custom"]

export function KittyThemePicker() {
  const { t } = useTranslation()
  const { mode, id, choice, accent, custom } = useKittyTheme()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function select(change: Partial<Appearance>) {
    setFailed(false)
    if (change.choice || change.mode) setBusy(true)
    try {
      await selectAppearance(change)
    } catch (error) {
      console.error("Unable to change appearance", error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const option = (value: Accent) => (
    <span className="flex items-center gap-2">
      <span className="accent-swatch" style={{ background: value === "custom" ? custom : swatches[value] }} />
      {t("appearance.colors." + value)}
    </span>
  )
  return <fieldset className="kitty-picker" disabled={busy}>
    <SettingRow title={t("appearance.style")}>
      <div className="theme-modes">
        {(["basic", "advanced"] as const).map(value =>
          <label key={value}>
            <input type="radio" name="theme-mode" value={value} checked={mode === value} onChange={() => void select({ mode: value })} />
            <span>{t("appearance." + value)}</span>
          </label>
        )}
      </div>
    </SettingRow>
    {mode === "basic" ? <>
      <SettingRow title={t("appearance.accent")} desc={t("appearance.hint")}>
        <Select<Accent> value={accent} onValueChange={value => { if (value) void select({ accent: value }) }}>
          <SelectTrigger size="sm" className="rounded-full" aria-label={t("appearance.accent")}>
            {option(accent)}
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false} className="min-w-48 rounded-xl">
            {colors.map(value => <SelectItem key={value} value={value}>{option(value)}</SelectItem>)}
          </SelectContent>
        </Select>
      </SettingRow>
      {accent === "custom" && <SettingRow title={t("appearance.custom")}>
        <input type="color" className="custom-swatch" aria-label={t("appearance.custom")}
          value={custom} onChange={e => void select({ custom: e.currentTarget.value })} />
        <input className="accent-hex" key={custom} aria-label="HEX" defaultValue={custom} maxLength={7}
          spellCheck={false} pattern="#?[0-9a-fA-F]{6}"
          onKeyDown={e => {
            if (e.key === "Escape") e.currentTarget.value = custom
            if (e.key === "Escape" || e.key === "Enter") e.currentTarget.blur()
          }}
          onBlur={e => {
            const hex = e.currentTarget.value.replace(/^#/, "")
            if (/^[a-f0-9]{6}$/i.test(hex)) void select({ custom: "#" + hex.toLowerCase() })
            else e.currentTarget.value = custom
          }} />
      </SettingRow>}
    </> : <div className="theme-artwork">
      <div className="kitty-options" role="group" aria-label={t("kitty.title")}>
        {([...themeIds, "auto"] as const).map(value =>
          <label key={value}>
            <input type="radio" name="kitty-theme" value={value} checked={choice === value} onChange={() => void select({ choice: value })} />
            <span className="kitty-preview">
              {value === "auto" ? <CalendarHeart size={26} /> : <img src={themeIcons[value]} alt="" draggable={false} />}
            </span>
            <span>{t("kitty." + value)}</span>
          </label>
        )}
      </div>
      <p aria-live="polite">{choice === "auto" ? t("kitty.schedule", { name: t("kitty." + id) }) : t("kitty.scope")}</p>
    </div>}
    {failed && <p role="alert">{t("kitty.failed")}</p>}
  </fieldset>
}
