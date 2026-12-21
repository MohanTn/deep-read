export const theme = {
  colors: {
    background: "#f7f6f2",
    surface: "#ffffff",
    text: "#1f2328",
    muted: "#656d76",
    border: "#d8dee4",
    accent: "#3b5bdb",
    accentText: "#ffffff",
    accentSoft: "#e7ecff",
    highlight: "#fff3bf",
    danger: "#c92a2a",
    codeBackground: "#f1f3f5",
    overlay: "rgba(15, 23, 42, 0.08)",
  },
  fonts: {
    body: "'Charter', 'Georgia', serif",
    ui: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },
  space: (n: number) => `${n * 4}px`,
  radius: "8px",
  shadow: "0 8px 32px rgba(15, 23, 42, 0.16)",
};

export type AppTheme = typeof theme;
