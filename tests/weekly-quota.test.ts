import { expect, test } from "bun:test"
import { quotaHighlights, resetCountdown, updateWeeklyQuota, weeklyQuota } from "../src/layout/weekly-quota"

const short = { usedPercent: 85, windowDurationMins: 300, resetsAt: 2000 }
const week = { usedPercent: 28, windowDurationMins: 10080, resetsAt: 5000 }
const limits = { limitId: "codex", primary: short, secondary: week }

const resets = (availableCount: number) => ({ availableCount, credits: null })

test("reset countdown shows whole days and hours, then hours and finally minutes", () => {
  const hour = 3_600_000
  expect(resetCountdown(65.5 * hour, hour)).toEqual({ key: "quota.days", days: 2, hours: 16 })
  expect(resetCountdown(24 * hour, 0)).toEqual({ key: "quota.days", days: 1, hours: 0 })
  expect(resetCountdown(24 * hour, 1)).toEqual({ key: "quota.hours", hours: 23 })
  expect(resetCountdown(hour, 1)).toEqual({ key: "quota.minutes", minutes: 59 })
  expect(resetCountdown(1000, 999)).toEqual({ key: "quota.minutes", minutes: 1 })
  expect(resetCountdown(1000, 1000)).toBeNull()
  expect(resetCountdown(null, 0)).toBeNull()
})

test("weekly quota uses the seven-day window in either position and converts seconds to milliseconds", () => {
  for (const value of [limits, { ...limits, primary: week, secondary: null }]) {
    expect(weeklyQuota(value, resets(2), 1000)).toMatchObject({ remaining: 72, resetsAt: 5000000, resetsLeft: 2 })
  }
})

test("zero remaining and zero resets are distinct from missing data", () => {
  expect(weeklyQuota({ ...limits, secondary: { ...week, usedPercent: 100 } }, resets(0), 1000))
    .toMatchObject({ remaining: 0, resetsLeft: 0 })
  expect(weeklyQuota({ ...limits, secondary: null }, null, 1000))
    .toMatchObject({ remaining: null, resetsAt: null, resetsLeft: null })
  expect(weeklyQuota(null, null).remaining).toBeNull()
})

test("an expired weekly window does not claim the quota has refilled", () => {
  expect(weeklyQuota(limits, resets(1), 5000000)).toMatchObject({ remaining: null, resetsAt: null })
})

test("partial updates preserve the weekly reset time and available credits, ignoring other limits", () => {
  const current = weeklyQuota(limits, resets(1), 1000)
  expect(updateWeeklyQuota(current, { ...limits, secondary: null }, 2000)).toBe(current)
  expect(updateWeeklyQuota(current, { ...limits, limitId: "other" }, 2000)).toBe(current)
  const partial = { ...limits, limitId: null, secondary: { ...week, usedPercent: 35, resetsAt: null } }
  expect(updateWeeklyQuota(current, partial, 2000)).toEqual({ ...current, remaining: 65 })
})

test("only the last 20% of weekly quota uses the theme color", () => {
  const quota = weeklyQuota(null, null, 1000)
  for (const remaining of [null, 21, 100]) expect(quotaHighlights({ ...quota, remaining }, 1000).low).toBe(false)
  for (const remaining of [0, 19, 20]) expect(quotaHighlights({ ...quota, remaining }, 1000).low).toBe(true)
})

test("credit expiry is independent of weekly reset and survives rolling usage updates", () => {
  const days = 24 * 60 * 60
  const credit = { status: "available", resetType: "codexRateLimits", expiresAt: 9 * days } as const
  const credits = [credit, { ...credit, expiresAt: 8 * days }, { ...credit, expiresAt: null },
    { ...credit, status: "redeemed" as const, expiresAt: 2 * days }, { ...credit, expiresAt: 1 }]
  const quota = weeklyQuota(limits, { availableCount: 3, credits }, 1000)
  expect(quota.creditExpiresAt).toBe(8 * days * 1000)
  expect(quotaHighlights(quota, days * 1000 - 1).expiring).toBe(false)
  expect(quotaHighlights(quota, days * 1000).expiring).toBe(true)
  expect(quotaHighlights(quota, 8 * days * 1000).expiring).toBe(false)
  expect(updateWeeklyQuota(quota, limits, 2000).creditExpiresAt).toBe(quota.creditExpiresAt)
  expect(weeklyQuota(limits, { availableCount: 0, credits }, 1000).creditExpiresAt).toBeNull()
  expect(quotaHighlights(weeklyQuota(limits, resets(1), 1000), 1000).expiring).toBe(false)
})
