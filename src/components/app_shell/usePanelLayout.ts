import { useState } from "react";

const KEY = "deep-read:layout";

export const LEFT = { min: 220, max: 480, initial: 288 };
export const RIGHT = { min: 320, max: 900, initial: 460 };

type Stored = { leftWidth: number; leftCollapsed: boolean; rightWidth: number };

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
    };
  } catch {
    return { leftWidth: LEFT.initial, leftCollapsed: false, rightWidth: RIGHT.initial };
  }
}

/**
 * Widths and collapsed state of the side panels, remembered per browser.
 * The right panel is collapsed per `sideKey`, so opening a new Ask or Research run always shows it.
 */
export function usePanelLayout(sideKey: string | undefined) {
  const [stored, setStored] = useState<Stored>(load);
  const [rightCollapsedFor, setRightCollapsedFor] = useState<string | null>(null);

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

  const rightCollapsed = sideKey !== undefined && rightCollapsedFor === sideKey;

  return {
    left: {
      width: stored.leftWidth,
      collapsed: stored.leftCollapsed,
      resize: (leftWidth: number) => update({ leftWidth }),
      toggle: () => update({ leftCollapsed: !stored.leftCollapsed }),
    },
    right: {
      width: stored.rightWidth,
      collapsed: rightCollapsed,
      resize: (rightWidth: number) => update({ rightWidth }),
      toggle: () => setRightCollapsedFor(rightCollapsed ? null : sideKey ?? null),
    },
  };
}
