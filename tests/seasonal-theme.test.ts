import { expect, test } from "bun:test"
import { resolveTheme, themeIds, validChoice } from "../src/seasonal-theme"

test("manual themes override all calendar changes", () => {
  for (const id of themeIds) {
    expect(validChoice(id)).toBe(true)
    for (const month of [0, 1, 5, 11]) expect(resolveTheme(id, new Date(2026, month, 25))).toBe(id)
  }
  expect(validChoice("auto")).toBe(true)
  expect(validChoice(null)).toBe(false)
  expect(validChoice("other")).toBe(false)
})

test("automatic theme follows the local date across holiday boundaries", () => {
  for (const [month, day, id] of [
    [11, 30, "classic"], [12, 1, "pink"], [12, 23, "pink"],
    [12, 24, "green"], [12, 26, "green"], [12, 27, "pink"],
    [12, 31, "red"], [1, 1, "red"], [1, 3, "red"], [1, 4, "classic"],
    [2, 14, "pink"], [2, 15, "classic"]
  ] as const) {
    expect(resolveTheme("auto", new Date(2026, month - 1, day))).toBe(id)
  }
})
