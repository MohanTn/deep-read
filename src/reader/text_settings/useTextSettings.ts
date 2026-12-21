import { useState } from "react";

const KEY = "deep-read:text";
const MIN_SCALE = 0.7;
const MAX_SCALE = 2;
const STEP = 0.1;

export const READER_FONTS = ["body", "book", "ui", "mono"] as const;
export type ReaderFont = (typeof READER_FONTS)[number];
export type TextSettings = { scale: number; font: ReaderFont };

const DEFAULTS: TextSettings = { scale: 1, font: "body" };

const clamp = (s: number) => Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, s)) * 10) / 10;
const isFont = (v: unknown): v is ReaderFont => READER_FONTS.some((f) => f === v);

function load(): TextSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return DEFAULTS;
    const { scale, font } = raw as Record<string, unknown>;
    return {
      scale: typeof scale === "number" ? clamp(scale) : DEFAULTS.scale,
      font: isFont(font) ? font : DEFAULTS.font,
    };
  } catch {
    return DEFAULTS;
  }
}

/** Zoom and font for the reading column only, persisted across documents. */
export function useTextSettings() {
  const [settings, setSettings] = useState(load);

  const update = (next: TextSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Blocked storage, the choice just will not persist.
    }
  };

  return {
    ...settings,
    canZoomIn: settings.scale < MAX_SCALE,
    canZoomOut: settings.scale > MIN_SCALE,
    zoomIn: () => update({ ...settings, scale: clamp(settings.scale + STEP) }),
    zoomOut: () => update({ ...settings, scale: clamp(settings.scale - STEP) }),
    reset: () => update({ ...settings, scale: DEFAULTS.scale }),
    setFont: (font: ReaderFont) => update({ ...settings, font }),
  };
}
