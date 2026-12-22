import { useState } from "react";
import { track } from "../../lib/track";

const KEY = "deep-read:text";
const MIN_SCALE = 0.7;
const MAX_SCALE = 2;
const STEP = 0.1;

export const READER_FONTS = ["ui", "body", "book", "mono"] as const;
export type ReaderFont = (typeof READER_FONTS)[number];
export type TextSettings = { scale: number; font: ReaderFont; chatScale: number };

const DEFAULTS: TextSettings = { scale: 1, font: "ui", chatScale: 1 };

const clamp = (s: number) => Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, s)) * 10) / 10;
const isFont = (v: unknown): v is ReaderFont => READER_FONTS.some((f) => f === v);

function load(): TextSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return DEFAULTS;
    const { scale, font, chatScale } = raw as Record<string, unknown>;
    const text = typeof scale === "number" ? clamp(scale) : DEFAULTS.scale;
    return {
      scale: text,
      font: isFont(font) ? font : DEFAULTS.font,
      // Before the chat had its own zoom, it starts at the size the reader chose for the text.
      chatScale: typeof chatScale === "number" ? clamp(chatScale) : text,
    };
  } catch {
    return DEFAULTS;
  }
}

/** Zoom and font for the reading column, and the chat column's own zoom, persisted across documents. */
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

  const zoomChat = (direction: "in" | "out" | "reset", next: number) => {
    const chatScale = clamp(next);
    update({ ...settings, chatScale });
    track("chat_zoom_changed", { direction, chatZoomLevel: chatScale, textZoomLevel: settings.scale });
  };

  return {
    ...settings,
    chat: {
      scale: settings.chatScale,
      canZoomIn: settings.chatScale < MAX_SCALE,
      canZoomOut: settings.chatScale > MIN_SCALE,
      zoomIn: () => zoomChat("in", settings.chatScale + STEP),
      zoomOut: () => zoomChat("out", settings.chatScale - STEP),
      reset: () => zoomChat("reset", DEFAULTS.chatScale),
    },
    canZoomIn: settings.scale < MAX_SCALE,
    canZoomOut: settings.scale > MIN_SCALE,
    zoomIn: () => update({ ...settings, scale: clamp(settings.scale + STEP) }),
    zoomOut: () => update({ ...settings, scale: clamp(settings.scale - STEP) }),
    reset: () => update({ ...settings, scale: DEFAULTS.scale }),
    setFont: (font: ReaderFont) => update({ ...settings, font }),
  };
}
