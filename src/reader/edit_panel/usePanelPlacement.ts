import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { anchorTop, canAnchor, lostEdge, overlaps, revealDelta } from "../../lib/panelAnchor";
import { track } from "../../lib/track";
import type { EditAnchor, PanelPlace } from "./types";

type State = Omit<PanelPlace, "backToPassage">;
type Held = { passage: HTMLElement; viewport: HTMLElement; offset: number; layoutKey: string };

const PENDING: State = { mode: "pending", top: 0, maxHeight: 0, lost: null };
/** Space between the window edge and a docked or scrolled to panel. */
const EDGE = 8;

const offsetOf = (passage: Element, viewport: Element) => passage.getBoundingClientRect().top - viewport.getBoundingClientRect().top;

/**
 * Keeps the edit panel level with the passage it edits. The panel scrolls with the page and docks to an edge by CSS,
 * so nothing is recomputed per scroll frame apart from whether the passage is still on screen.
 * `layoutKey` changes whenever the rendered text, its size or its folding does.
 */
export function usePanelPlacement(contentRef: RefObject<HTMLElement | null>, anchor: EditAnchor | null, layoutKey: string, zoom: number) {
  const [state, setState] = useState<State>(PENDING);
  const [tick, setTick] = useState(0);
  const blockIndex = anchor?.blockIndex ?? null;
  /** The passage and where it was on screen, so opening and closing the panel does not move it. */
  const held = useRef<Held | null>(null);
  const openedFor = useRef<number | null>(null);

  const find = useCallback(() => {
    const container = contentRef.current;
    const viewport = container?.closest<HTMLElement>("[data-reader-viewport]");
    const sheet = container?.parentElement;
    const passage = blockIndex === null ? null : container?.querySelector<HTMLElement>(`[data-block-index="${blockIndex}"]`);
    return container && viewport && sheet && passage ? { container, viewport, sheet, passage } : null;
  }, [contentRef, blockIndex]);

  useLayoutEffect(() => {
    if (blockIndex === null) {
      const last = held.current;
      if (last?.passage.isConnected) last.viewport.scrollTop += offsetOf(last.passage, last.viewport) - last.offset;
      held.current = null;
      openedFor.current = null;
      setState(PENDING);
      return;
    }
    const found = find();
    if (!found) return;
    const { container, viewport, sheet, passage } = found;
    const rect = passage.getBoundingClientRect();
    const mode = canAnchor(viewport.clientWidth, rect.height) ? "anchored" : "fallback";
    if (mode !== state.mode) {
      // Measured before the column gives way to the panel, and restored once it has.
      held.current = { passage, viewport, offset: offsetOf(passage, viewport), layoutKey };
      setState((s) => ({ ...s, mode }));
      return;
    }
    const panel = sheet.querySelector<HTMLElement>("[role='dialog']");
    const opening = anchor?.id ?? blockIndex;
    if (openedFor.current === opening && held.current && held.current.layoutKey !== layoutKey) {
      // The text changed around the open panel, such as by the edit itself. The passage stays where it was.
      viewport.scrollTop += offsetOf(passage, viewport) - held.current.offset;
    }
    if (openedFor.current !== opening) {
      openedFor.current = opening;
      const height = panel?.offsetHeight ?? 0;
      const view = viewport.clientHeight;
      if (mode === "anchored") {
        const before = held.current?.passage === passage ? held.current.offset : offsetOf(passage, viewport);
        viewport.scrollTop += offsetOf(passage, viewport) - before;
        viewport.scrollTop += revealDelta(offsetOf(passage, viewport), height, view);
      } else {
        // The fallback panel sits at the top of the window, the passage goes under it.
        const offset = offsetOf(passage, viewport);
        if (offset < height + EDGE || offset + passage.offsetHeight > view) viewport.scrollTop += offset - height - EDGE;
      }
      const passageBox = passage.getBoundingClientRect();
      track("edit_panel_opened", {
        anchorId: `b${blockIndex}`,
        headingPath: anchor?.section ?? "",
        placement: mode,
        anchorInViewport: lostEdge(passageBox, viewport.getBoundingClientRect()) === null,
        viewportWidth: viewport.clientWidth,
        zoomLevel: zoom,
      });
      if (mode === "anchored" && panel) {
        const box = panel.getBoundingClientRect();
        const hit = [...container.querySelectorAll("[data-edit-target]")].find((el) => overlaps(box, el.getBoundingClientRect()));
        if (hit) track("edit_panel_overlap_detected", { anchorId: `b${blockIndex}`, overlapPx: hit.getBoundingClientRect().right - box.left });
      }
    }
    held.current = { passage, viewport, offset: offsetOf(passage, viewport), layoutKey };
    const top = anchorTop(passage.getBoundingClientRect(), sheet.getBoundingClientRect());
    const maxHeight = Math.max(0, viewport.clientHeight - 2 * EDGE);
    setState((s) => (s.top === top && s.maxHeight === maxHeight ? s : { ...s, top, maxHeight }));
  }, [blockIndex, state.mode, layoutKey, tick, find, zoom, anchor?.id, anchor?.section]);

  // Watch for the passage leaving the screen, at most once per frame.
  useEffect(() => {
    const found = find();
    if (!found) return;
    const { viewport, sheet, passage } = found;
    let frame = 0;
    let was: State["lost"] = null;
    const opened = viewport.scrollTop;
    const check = () => {
      frame = 0;
      const lost = lostEdge(passage.getBoundingClientRect(), viewport.getBoundingClientRect());
      if (held.current) held.current.offset = offsetOf(passage, viewport);
      if (lost && !was) {
        track("edit_panel_anchor_lost", { anchorId: `b${blockIndex}`, dockedEdge: lost, scrollDistancePx: Math.abs(viewport.scrollTop - opened) });
      }
      was = lost;
      setState((s) => (s.lost === lost ? s : { ...s, lost }));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(check);
    };
    viewport.addEventListener("scroll", onScroll, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => setTick((n) => n + 1));
    observer?.observe(viewport);
    observer?.observe(sheet);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [find, blockIndex, layoutKey]);

  const backToPassage = () => find()?.passage.scrollIntoView?.({ block: "center" });

  /** Puts the keyboard back on the passage, without moving the page. */
  const focusPassage = () => {
    const passage = find()?.passage;
    if (!passage) return;
    passage.tabIndex = -1;
    passage.focus({ preventScroll: true });
  };

  const place: PanelPlace = { ...(blockIndex === null ? PENDING : state), backToPassage };
  return { place, focusPassage };
}
