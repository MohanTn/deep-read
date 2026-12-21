import { useEffect, useState } from "react";
import type { Heading } from "../../lib/sections";

/** Pixels below the top of the page column where a heading counts as "current". */
const ACTIVE_OFFSET = 24;

/** Tracks which heading the reader is currently in, so the outline can highlight it. */
export function useOutline(headings: Heading[]) {
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current: number | null = null;
      for (const h of headings) {
        const el = document.querySelector(`[data-block-index="${h.index}"]`);
        if (!el) continue;
        // The page scrolls inside its own column, so measure from that column's top, not the window's.
        const top = el.closest("[data-reader-viewport]")?.getBoundingClientRect().top ?? 0;
        if (el.getBoundingClientRect().top - top - ACTIVE_OFFSET > 0) break;
        current = h.index;
      }
      setActive(current ?? headings[0]?.index ?? null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // Capture, because scroll events from the page column do not bubble to the document.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      if (frame) cancelAnimationFrame(frame);
    };
  }, [headings]);

  return { active };
}
