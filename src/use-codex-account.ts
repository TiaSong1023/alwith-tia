import { codexSettingsBridge, serveSettingsBridge } from "@alwith/module-chat/settings"
import { emitTo, listen } from "@tauri-apps/api/event"
import { useEffect, useState } from "react"
import { client } from "./client"
import { updateWeeklyQuota, weeklyQuota, type WeeklyQuota } from "./layout/weekly-quota"

/** Reuse the settings window's account reads, including sign-in, sign-out and credit redemptions. */
export function useCodexAccount() {
  const [quota, setQuota] = useState<WeeklyQuota | null>(null)
  useEffect(() => {
    const bridge = codexSettingsBridge(client)
    let quotaSnapshot: WeeklyQuota | null = null
    let generation = 0
    let timer: number | undefined
    const publish = (next: WeeklyQuota | null) => {
      if (quotaSnapshot === next) return
      quotaSnapshot = next
      setQuota(next)
      window.clearTimeout(timer)
      const nextChange = Math.min(next?.resetsAt ?? Infinity, next?.creditExpiresAt ?? Infinity)
      if (Number.isFinite(nextChange)) {
        timer = window.setTimeout(() => {
          publish(null)
          refresh()
        }, Math.min(nextChange - Date.now() + 1000, 2_147_483_647))
      }
    }
    const account = async () => {
      const request = ++generation
      try {
        const value = await bridge.account()
        if (request === generation) {
          publish(value?.account.account?.type === "chatgpt"
            ? weeklyQuota(value.rateLimits, value.resetCredits ?? null) : null)
        }
        return value
      } catch (error) {
        if (request === generation) publish(null)
        throw error
      }
    }
    const refresh = () => void account().catch(error => console.warn("Codex quota unavailable", error))
    const stop = serveSettingsBridge({
      ...bridge,
      account,
      onRateLimits: listener => bridge.onRateLimits(limits => {
        listener(limits)
        if (quotaSnapshot) publish(updateWeeklyQuota(quotaSnapshot, limits))
      })
    }, { listen, emitTo })
    // The bridge reads on connection changes. A remounted view may already be connected.
    if (bridge.agent()) refresh()
    return () => {
      generation++
      window.clearTimeout(timer)
      stop()
    }
  }, [])
  return quota
}
