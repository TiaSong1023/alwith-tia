export const themeIds = ["classic", "green", "pink", "red"] as const
export type ThemeId = typeof themeIds[number]
export type ThemeChoice = ThemeId | "auto"

export function validChoice(value: unknown): value is ThemeChoice {
  return value === "auto" || themeIds.some(id => id === value)
}

// Use the local calendar, including on either side of the year boundary.
export function resolveTheme(choice: ThemeChoice, today = new Date()): ThemeId {
  if (choice !== "auto") return choice
  const day = (today.getMonth() + 1) * 100 + today.getDate()
  if (day >= 1231 || day <= 103) return "red"
  if (day >= 1224 && day <= 1226) return "green"
  if (day >= 1201 || day === 214) return "pink"
  return "classic"
}
