// Palette from the md-mermaid-view-app design language: neutral greys, one orange accent, blue selection.
const light = {
  bg: "#ffffff",
  panelBg: "#f4f4f4",
  raisedBg: "#ffffff",
  raisedHover: "#f0f0f0",
  insetBg: "#f6f6f6",
  insetBg2: "#f2f2f2",
  border: "#cccccc",
  borderStrong: "#999999",
  borderSoft: "#e0e0e0",
  borderInput: "#bbbbbb",
  text: "#1a1a1a",
  textStrong: "#000000",
  textMuted: "#444444",
  textDim: "#555555",
  textFaint: "#666666",
  textFainter: "#777777",
  textFaintest: "#888888",
  textGhost: "#999999",
  selectedBg: "#d8e6f8",
  selectedBorder: "#9dbde0",
  selectedText: "#5a7195",
  link: "#0645ad",
  accent: "#e64a19",
  accentText: "#ffffff",
  ok: "#558b2f",
  warn: "#b7791f",
  bad: "#c62828",
  bannerText: "#1f3d5c",
  bannerBg: "#e8f0fa",
  bannerBorder: "#c3d5ec",
  shadowSoft: "rgba(0, 0, 0, 0.08)",
  shadowStrong: "rgba(0, 0, 0, 0.18)",
  scrim: "rgba(0, 0, 0, 0.45)",
};

export type ColorName = keyof typeof light;

const dark: Record<ColorName, string> = {
  bg: "#1e1e1e",
  panelBg: "#252526",
  raisedBg: "#2d2d2d",
  raisedHover: "#3a3a3a",
  insetBg: "#2a2a2a",
  insetBg2: "#333333",
  border: "#3c3c3c",
  borderStrong: "#555555",
  borderSoft: "#3a3a3a",
  borderInput: "#4a4a4a",
  text: "#e8e8e8",
  textStrong: "#ffffff",
  textMuted: "#cfcfcf",
  textDim: "#b8b8b8",
  textFaint: "#a0a0a0",
  textFainter: "#8f8f8f",
  textFaintest: "#7a7a7a",
  textGhost: "#6a6a6a",
  selectedBg: "#264f78",
  selectedBorder: "#1f3d5c",
  selectedText: "#9cc3e5",
  link: "#7ab8ff",
  accent: "#ff6a3d",
  accentText: "#ffffff",
  ok: "#8bc34a",
  warn: "#e0b040",
  bad: "#ff8a8a",
  bannerText: "#9cc3e5",
  bannerBg: "#1f2d3d",
  bannerBorder: "#2c4560",
  shadowSoft: "rgba(0, 0, 0, 0.35)",
  shadowStrong: "rgba(0, 0, 0, 0.6)",
  scrim: "rgba(0, 0, 0, 0.7)",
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
    ui: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    body: "'Charter', 'Georgia', serif",
    book: "'Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Book Antiqua', serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  },
  space: (n: number) => `${n * 4}px`,
  /** Buttons, inputs, list rows and code. */
  radius: "3px",
  /** Floating menus, popovers and cards. */
  radiusPop: "4px",
  popShadow: `0 4px 14px ${colors.shadowStrong}`,
};

export type AppTheme = typeof theme;
