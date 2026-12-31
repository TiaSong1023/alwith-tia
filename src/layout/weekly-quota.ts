import type { RateLimitSnapshot } from "@alwith/module-chat/client"
import type { ResetCredit } from "@alwith/module-chat/settings"

type Limits = Pick<RateLimitSnapshot, "primary" | "secondary" | "limitId">

export type WeeklyQuota = {
  limitId: string
  remaining: number | null
  resetsAt: number | null
  resetsLeft: number | null
  creditExpiresAt: number | null
}

export function resetCountdown(resetsAt: number | null, now: number) {
  if (resetsAt === null || resetsAt <= now) return null
  const ms = resetsAt - now
  const hours = Math.floor(ms / 3_600_000)
  if (hours >= 24) return { key: "quota.days", days: Math.floor(hours / 24), hours: hours % 24 } as const
  if (hours > 0) return { key: "quota.hours", hours } as const
  return { key: "quota.minutes", minutes: Math.max(1, Math.floor(ms / 60_000)) } as const
}

// Either window can be the seven-day one. Never substitute the five-hour limit.
function weeklyWindow(limits: Limits | null) {
  return [limits?.primary, limits?.secondary].find(window => window?.windowDurationMins === 7 * 24 * 60)
}

function weeklyUsage(limits: Limits | null, now: number) {
  const week = weeklyWindow(limits)
  const reset = week?.resetsAt ? week.resetsAt * 1000 : null
  const current = reset === null || reset > now
  return {
    limitId: limits?.limitId ?? "codex",
    remaining: current && week && Number.isFinite(week.usedPercent)
      ? 100 - Math.round(Math.min(100, Math.max(0, week.usedPercent))) : null,
    resetsAt: current ? reset : null
  }
}

type CreditSummary = {
  availableCount: number
  credits: Pick<ResetCredit, "expiresAt" | "status" | "resetType">[] | null
}

export function weeklyQuota(limits: Limits | null, resets: CreditSummary | null, now = Date.now()): WeeklyQuota {
  const count = resets?.availableCount
  const resetsLeft = count !== undefined && Number.isSafeInteger(count) && count >= 0 ? count : null
  let creditExpiresAt: number | null = null
  // The count may exceed the number of details provided. Only use known expirations.
  if (resetsLeft) {
    for (const credit of resets?.credits ?? []) {
      if (credit.status !== "available" || credit.resetType !== "codexRateLimits" || credit.expiresAt == null) continue
      const expires = credit.expiresAt * 1000
      if (expires > now && (creditExpiresAt === null || expires < creditExpiresAt)) creditExpiresAt = expires
    }
  }
  return { ...weeklyUsage(limits, now), resetsLeft, creditExpiresAt }
}

export function quotaHighlights(quota: WeeklyQuota, now: number) {
  const expires = quota.creditExpiresAt
  return {
    low: quota.remaining !== null && quota.remaining <= 20,
    expiring: expires !== null && expires > now && expires - now <= 7 * 24 * 60 * 60 * 1000
  }
}

// Rolling events may only describe the short window and never include reset credits.
export function updateWeeklyQuota(previous: WeeklyQuota, limits: Limits, now = Date.now()): WeeklyQuota {
  if (limits.limitId != null && limits.limitId !== previous.limitId) return previous
  const week = weeklyWindow(limits)
  if (!week) return previous
  const next = { ...previous, ...weeklyUsage(limits, now) }
  next.limitId = previous.limitId
  if (week.resetsAt == null && previous.resetsAt && previous.resetsAt > now) next.resetsAt = previous.resetsAt
  return next
}
