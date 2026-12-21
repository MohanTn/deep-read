import { useEffect, useState } from "react";

const KEY = "deep-read:layout";

export const LEFT = { min: 180, max: 420, initial: 220 };
export const RIGHT = { min: 280, max: 680, initial: 360 };
/** The page column never gets narrower than this while a side panel is dragged. */
export const MIN_PAGE = 380;
/** Both resize handles together. */
const HANDLES = 8;

type Stored = { leftWidth: number; leftCollapsed: boolean; rightWidth: number; chatHiddenAt: string | null };

const clamp = (value: unknown, { min, max, initial }: typeof LEFT) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : initial;

function load(): Stored {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const s = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
    return {
      leftWidth: clamp(s.leftWidth, LEFT),
      leftCollapsed: s.leftCollapsed === true,
      rightWidth: clamp(s.rightWidth, RIGHT),
      chatHiddenAt: typeof s.chatHiddenAt === "string" ? s.chatHiddenAt : null,
    };
  } catch {
    return { leftWidth: LEFT.initial, leftCollapsed: false, rightWidth: RIGHT.initial, chatHiddenAt: null };
  }
}

/** Largest width for one panel that still leaves MIN_PAGE for the page next to the other panel. */
const roomFor = (limit: number, other: number) =>
  Math.max(0, Math.min(limit, (typeof window === "undefined" ? Infinity : window.innerWidth) - other - HANDLES - MIN_PAGE));

/**
 * Widths and collapsed state of the sidebar and the docked chat, remembered per browser.
 * The chat is hidden for one `chatKey`, so a new Ask (a new key) shows it again.
 * Ctrl+B toggles the sidebar, Ctrl+J the chat.
 */
export function usePanelLayout(chatKey: string | undefined) {
  const [stored, setStored] = useState<Stored>(load);

  const update = (patch: Partial<Stored>) =>
    setStored((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Storage blocked, the layout just will not persist.
      }
      return next;
    });

  const hasChat = chatKey !== undefined;
  const chatHidden = hasChat && stored.chatHiddenAt === chatKey;
  const toggleLeft = () => update({ leftCollapsed: !stored.leftCollapsed });
  const toggleChat = () => hasChat && update({ chatHiddenAt: chatHidden ? null : chatKey });
  const leftShown = stored.leftCollapsed ? 0 : stored.leftWidth;
  const rightShown = hasChat && !chatHidden ? stored.rightWidth : 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === "b") {
        e.preventDefault();
        toggleLeft();
      } else if (e.key === "j" && hasChat) {
        e.preventDefault();
        toggleChat();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return {
    left: {
      width: stored.leftWidth,
      collapsed: stored.leftCollapsed,
      max: Math.max(LEFT.min, roomFor(LEFT.max, rightShown)),
      resize: (leftWidth: number) => update({ leftWidth }),
      toggle: toggleLeft,
    },
    right: {
      width: stored.rightWidth,
      collapsed: chatHidden,
      max: Math.max(RIGHT.min, roomFor(RIGHT.max, leftShown)),
      resize: (rightWidth: number) => update({ rightWidth }),
      toggle: toggleChat,
    },
  };
}
