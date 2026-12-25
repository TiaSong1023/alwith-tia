import { DevicePanel } from "@alwith/module-device/preview"
import { deviceBridge } from "@alwith/module-device/tauri"
import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { PanelButtons, type PanelActions } from "./panels"

export default function Simulator({ sessionId, actions }: { sessionId: string | null; actions: PanelActions }) {
  const { t, i18n } = useTranslation()
  const bridge = useMemo(() => sessionId ? deviceBridge(sessionId) : null, [sessionId])
  if (!bridge) return <div className="file-panel"><PanelButtons {...actions} /><div className="panel-empty">{t("connecting")}</div></div>
  return <DevicePanel key={sessionId} bridge={bridge} language={i18n.language}
    maximized={actions.maximized} onMaximize={actions.maximize} onClose={actions.close}
    className="h-full min-h-0 flex-1" />
}
