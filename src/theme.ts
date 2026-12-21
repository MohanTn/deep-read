const light = {
  background: "#f4f5f7",
  surface: "#ffffff",
  text: "#111827",
  muted: "#6b7280",
  border: "#e3e6eb",
  accent: "#3b5bdb",
  accentText: "#ffffff",
  accentSoft: "#eef1fe",
  highlight: "#fff3bf",
  danger: "#c92a2a",
  dangerSoft: "#ffe3e3",
  success: "#15803d",
  successSoft: "#dcfce7",
  warning: "#a16207",
  warningSoft: "#fef3c7",
  codeBackground: "#f3f4f6",
  overlay: "rgba(15, 23, 42, 0.05)",
  scrim: "rgba(15, 23, 42, 0.6)",
  cardShadow: "rgba(15, 23, 42, 0.06)",
};

export type ColorName = keyof typeof light;

const dark: Record<ColorName, string> = {
  background: "#0f1115",
  surface: "#171a21",
  text: "#e6e8eb",
  muted: "#9aa3ad",
  border: "#2a2f38",
  accent: "#7c95ff",
  accentText: "#0f1115",
  accentSoft: "#1f2747",
  highlight: "#3d3413",
  danger: "#ff6b6b",
  dangerSoft: "#3d1a1d",
  success: "#4ade80",
  successSoft: "#14301f",
  warning: "#facc15",
  warningSoft: "#3a3112",
  codeBackground: "#20242c",
  overlay: "rgba(255, 255, 255, 0.06)",
  scrim: "rgba(0, 0, 0, 0.7)",
  cardShadow: "rgba(0, 0, 0, 0.35)",
};

export const palettes = { dark, light };

export type ThemeMode = keyof typeof palettes;

/** CSS custom property declarations for one palette, applied on :root by the global style. */
export function paletteCss(mode: ThemeMode): string {
  return Object.entries(palettes[mode])
    .map(([name, value]) => `--dr-${name}: ${value};`)
    .join(" ");
}

// Components read colors as CSS variables, so switching mode (or printing) needs no re-render.
const colors = Object.fromEntries(Object.keys(light).map((name) => [name, `var(--dr-${name})`])) as Record<ColorName, string>;

export const theme = {
  colors,
  fonts: {
    body: "'Charter', 'Georgia', serif",
    book: "'Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Book Antiqua', serif",
    ui: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },
  space: (n: number) => `${n * 4}px`,
  radius: "8px",
  radiusLarge: "12px",
  shadow: "0 8px 32px rgba(15, 23, 42, 0.16)",
  cardShadow: `0 1px 3px ${colors.cardShadow}`,
};

export type AppTheme = typeof theme;
