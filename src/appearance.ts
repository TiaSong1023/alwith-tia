import { validChoice, type ThemeChoice } from "./seasonal-theme"

export const swatches = {
  default: "#0285ff", blue: "#2966ca", green: "#46af54", yellow: "#f5c338",
  pink: "#ef72ac", orange: "#f27a32", purple: "#8750ed", black: "#111111"
}
export type Accent = keyof typeof swatches | "custom"
export type Appearance = {
  mode: "basic" | "advanced"
  choice: ThemeChoice
  accent: Accent
  custom: string
}

export function readAppearance(saved: string | null, fallback: ThemeChoice): Appearance {
  // Older versions saved just the Kitty design name.
  const initial: Appearance = {
    mode: validChoice(saved) ? "advanced" : "basic",
    choice: validChoice(saved) ? saved : fallback,
    accent: "default",
    custom: swatches.purple
  }
  if (!saved || validChoice(saved)) return initial
  try {
    const value = JSON.parse(saved)
    if (!value || typeof value !== "object") return initial
    return {
      mode: value.mode === "advanced" ? "advanced" : "basic",
      choice: validChoice(value.choice) ? value.choice : initial.choice,
      accent: typeof value.accent === "string" && (value.accent === "custom" || Object.hasOwn(swatches, value.accent))
        ? value.accent : initial.accent,
      custom: typeof value.custom === "string" && /^#[a-f0-9]{6}$/i.test(value.custom) ? value.custom : initial.custom
    }
  } catch {
    return initial
  }
}

// Keep the chosen hue, adjusting brightness only when needed for labels on
// the desktop shell's white and #181818 backgrounds.
function legible(hex: string, dark: boolean) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  for (let step = 0; step <= 100; step++) {
    const channels = rgb.map(c => Math.round(c + ((dark ? 255 : 0) - c) * step / 100))
    const [r, g, b] = channels.map(c => c <= 10 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4)
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if (dark ? luminance >= 0.23 : luminance <= 0.18)
      return "#" + channels.map(c => c.toString(16).padStart(2, "0")).join("")
  }
  return dark ? "#ffffff" : "#000000"
}

export function accentPalette({ accent, custom }: Pick<Appearance, "accent" | "custom">) {
  const color = accent === "custom" ? custom : swatches[accent]
  const night = accent === "black" ? "#fafafa" : accent === "default" ? "#339cff" : color
  return { color, light: legible(color, false), dark: legible(night, true) }
}
