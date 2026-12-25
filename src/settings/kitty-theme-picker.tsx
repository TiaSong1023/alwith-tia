import { CalendarHeart } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { selectKittyTheme, themeIcons, useKittyTheme } from "../kitty-theme"
import { themeIds, type ThemeChoice } from "../seasonal-theme"

export function KittyThemePicker() {
  const { t } = useTranslation()
  const { id, choice } = useKittyTheme()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function select(value: ThemeChoice) {
    setBusy(true)
    setFailed(false)
    try {
      await selectKittyTheme(value)
    } catch (error) {
      console.error("Unable to change Kitty theme", error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return <fieldset className="kitty-picker" disabled={busy}>
    <legend>{t("kitty.title")}</legend>
    <div className="kitty-options">
      {([...themeIds, "auto"] as const).map(value =>
        <label key={value}>
          <input type="radio" name="kitty-theme" value={value} checked={choice === value} onChange={() => void select(value)} />
          <span className="kitty-preview">
            {value === "auto" ? <CalendarHeart size={26} /> : <img src={themeIcons[value]} alt="" draggable={false} />}
          </span>
          <span>{t("kitty." + value)}</span>
        </label>
      )}
    </div>
    <p aria-live="polite">{choice === "auto" ? t("kitty.schedule", { name: t("kitty." + id) }) : t("kitty.scope")}</p>
    {failed && <p role="alert">{t("kitty.failed")}</p>}
  </fieldset>
}
