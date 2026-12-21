import { useEffect, useState } from "react";
import type { Heading } from "../../lib/sections";

/** Pixels below the viewport top where a heading counts as "current", roughly under the sticky top bar. */
const ACTIVE_OFFSET = 96;

/** Tracks which heading the reader is currently in, so the mini map can highlight it. */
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
        if (el.getBoundingClientRect().top - ACTIVE_OFFSET > 0) break;
        current = h.index;
      }
      setActive(current ?? headings[0]?.index ?? null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [headings]);

  return { active };
}
