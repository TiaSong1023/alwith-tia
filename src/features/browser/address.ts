import { resolveAddress as resolve } from "@alwith/module-browser/core"
import i18n from "i18next"

export { extensionsPage, extensionStore, sourcePrefix, translationOf } from "@alwith/module-browser/core"
export const resolveAddress = (text: string, provider?: string) => resolve(text, provider, {
  noCredentials: i18n.t("browser.noCredentialsInAddress"), webOnly: i18n.t("browser.webOnly")
})
