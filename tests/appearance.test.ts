import { expect, test } from "bun:test"
import { accentPalette, readAppearance, swatches } from "../src/appearance"
import { themeIds } from "../src/seasonal-theme"

test("new profiles start with a neutral background, and stored Kitty choices stay active", () => {
  expect(readAppearance(null, "pink")).toMatchObject({ mode: "basic", accent: "default", choice: "pink" })
  for (const choice of [...themeIds, "auto"]) {
    expect(readAppearance(choice, "pink")).toMatchObject({ mode: "advanced", choice })
  }
})

test("each mode preserves the other mode's selection, including custom colors and the holiday schedule", () => {
  for (const mode of ["basic", "advanced"] as const) {
    const settings = { mode, choice: "auto", accent: "custom", custom: "#0758bc" } as const
    expect(readAppearance(JSON.stringify(settings), "pink")).toEqual(settings)
  }
})

test("invalid preferences cannot supply CSS values or unknown icon names", () => {
  const initial = readAppearance(null, "classic")
  for (const saved of ["invalid", "null", "{}", JSON.stringify({ mode: "x", choice: "y", accent: "__proto__", custom: "var(--color)" })]) {
    expect(readAppearance(saved, "classic")).toEqual(initial)
  }
})

function luminance(hex: string) {
  const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}

test("preset and custom accents maintain contrast on the basic light and dark surfaces", () => {
  for (const custom of [...Object.values(swatches), "#000000", "#ffffff", "#ffff00", "#181818", "#525252"]) {
    const { light, dark } = accentPalette({ accent: "custom", custom })
    expect(1.05 / (luminance(light) + 0.05)).toBeGreaterThanOrEqual(4.5)
    expect((luminance(dark) + 0.05) / (luminance("#181818") + 0.05)).toBeGreaterThanOrEqual(4.5)
  }
})
