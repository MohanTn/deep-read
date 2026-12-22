import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { fitBlocks, MAX_SENTENCES, rowFits, unitsOf } from "../../lib/lineBlocks";
import { buildFocusLine } from "../../lib/lineFocus";
import { anchorOf, findStop, firstVisibleAnchor, measureStops, positionOf, type Anchor, type LineStop } from "../../lib/lineStops";
import { track } from "../../lib/track";

const KEY = "deep-read:reading";
export const MIN_MAGNIFICATION = 1.4;
export const MAX_MAGNIFICATION = 3;
export const DEFAULT_MAGNIFICATION = 1.8;
const STEP = 0.2;
/** Space kept free on each side of the enlarged block. */
export const SIDE_PADDING = 24;
/** Share of the window height an enlarged block may use, with room left for its frame. */
export const FIT_HEIGHT = 0.9;

export type ReadingHint = "keys" | "end" | "empty" | "off";
const HINT_MS: Record<ReadingHint, number> = { keys: 4000, end: 2000, empty: 3000, off: 2000 };

/** The enlarged block: the stops of one step, from the first to the last. */
export type ReadingBlock = { stops: LineStop[]; unit: number; step: number; top: number; height: number };

type Args = {
  contentRef: RefObject<HTMLElement | null>;
  /** False while the page cannot be read line by line, for example in the source editor. */
  enabled: boolean;
  /** Changes whenever the text size, font or rendered content changes, so lines are measured again. */
  layoutKey: string;
};

const clamp = (m: number) => Math.round(Math.min(MAX_MAGNIFICATION, Math.max(MIN_MAGNIFICATION, m)) * 10) / 10;

/** The saved magnification, or the default when it is missing, unreadable or out of range. */
export function loadMagnification(): number {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && typeof raw === "object") {
      const { version, magnification } = raw as Record<string, unknown>;
      if (version === 1 && typeof magnification === "number" && magnification >= MIN_MAGNIFICATION && magnification <= MAX_MAGNIFICATION) {
        return clamp(MIN_MAGNIFICATION + Math.round((magnification - MIN_MAGNIFICATION) / STEP) * STEP);
      }
    }
  } catch {
    // Unreadable or blocked storage falls back to the default.
  }
  return DEFAULT_MAGNIFICATION;
}

function saveMagnification(magnification: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, magnification }));
  } catch {
    // Blocked storage, the choice just will not persist.
  }
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  return target.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset"].includes((target as HTMLInputElement).type);
}

const dialogOpen = () => document.querySelector("dialog[open], [role='dialog'][aria-modal='true']") !== null;

const viewportOf = (container: HTMLElement | null) => container?.closest<HTMLElement>("[data-reader-viewport]") ?? null;

/** What the mode must not change on the page, compared before and after a toggle. */
const layoutOf = (container: HTMLElement, viewport: HTMLElement) => ({
  width: container.offsetWidth,
  scrollTop: viewport.scrollTop,
  viewportWidth: viewport.clientWidth,
});

/**
 * Line reading mode. A block of a few sentences is enlarged over the dimmed page, the arrow keys move it.
 * The page itself is never resized or scrolled by turning the mode on or off.
 */
export function useLineReading({ contentRef, enabled, layoutKey }: Args) {
  const [active, setActive] = useState(false);
  const [magnification, setMagnification] = useState(loadMagnification);
  const [block, setBlock] = useState<ReadingBlock | null>(null);
  const [hint, setHint] = useState<ReadingHint | null>(null);
  const [tick, setTick] = useState(0);
  /** A hidden copy of the enlarged block, used to ask whether a candidate fits. */
  const measurerRef = useRef<HTMLDivElement>(null);
  const units = useRef<LineStop[][]>([]);
  /** Steps of each unit, worked out when first visited and kept until the next measure. */
  const partitions = useRef(new Map<number, LineStop[][]>());
  /** The focused content, kept across rewraps. Updated every time focus moves. */
  const anchor = useRef<Anchor | null>(null);
  /** Page size at the last measure, so the resize observer ignores changes that measuring caused. */
  const measured = useRef({ width: 0, height: 0 });
  const enteredAt = useRef<number | null>(null);
  const moved = useRef<{ from: number; at: number } | null>(null);
  const remeasureReason = useRef("layout");
  const toggled = useRef<ReturnType<typeof layoutOf> | null>(null);
  const frame = useRef(false);
  const blockRef = useRef(block);
  blockRef.current = block;

  const fits = useCallback(
    (stops: LineStop[]) => {
      const box = measurerRef.current;
      const viewport = viewportOf(contentRef.current);
      const first = stops[0];
      // Tables and diagrams are scaled to the window instead of split.
      if (!box || !viewport || first.kind === "table" || first.kind === "media") return true;
      const source = contentRef.current?.querySelector<HTMLElement>(`[data-block-index="${first.blockIndex}"]`);
      const copy = source ? buildFocusLine(source, first, stops[stops.length - 1]) : null;
      box.replaceChildren(...(copy ? [copy] : []));
      box.style.width = `${viewport.clientWidth}px`;
      const fit = box.offsetHeight <= viewport.clientHeight * FIT_HEIGHT;
      box.replaceChildren();
      return fit;
    },
    [contentRef],
  );

  /** Lays the whole table out once, instead of once for every candidate step. */
  const tableFits = useCallback(
    (rows: LineStop[]) => {
      const box = measurerRef.current;
      const viewport = viewportOf(contentRef.current);
      const first = rows[0];
      const source = contentRef.current?.querySelector<HTMLElement>(`[data-block-index="${first.blockIndex}"]`);
      const copy = source ? buildFocusLine(source, first, rows[rows.length - 1]) : null;
      if (!box || !viewport || !copy) return null;
      box.style.width = `${viewport.clientWidth}px`;
      box.replaceChildren(copy);
      // Exact widths, so pinning them later gives the same wrapping and no second layout is needed now.
      const columns = [...(copy.querySelector("tr")?.children ?? [])].map((cell) => cell.getBoundingClientRect().width);
      if (columns.every((width) => width > 0)) for (const row of rows) row.columns = columns;
      const heights = [...copy.querySelectorAll<HTMLElement>("tbody tr")].map((row) => row.offsetHeight);
      const chrome = box.offsetHeight - heights.reduce((sum, height) => sum + height, 0);
      box.replaceChildren();
      return rowFits(heights, first.itemIndex ?? 0, chrome, viewport.clientHeight * FIT_HEIGHT);
    },
    [contentRef],
  );

  const stepsOf = useCallback(
    (unit: number) => {
      let steps = partitions.current.get(unit);
      if (!steps) {
        const list = units.current[unit];
        const rowsFit = list[0].kind === "tableRow" ? tableFits(list) : null;
        partitions.current.set(unit, (steps = fitBlocks(list, rowsFit ?? fits)));
      }
      return steps;
    },
    [fits, tableFits],
  );

  const show = useCallback(
    (unit: number, step: number) => {
      const began = performance.now();
      const steps = stepsOf(unit);
      const stops = steps[step];
      const top = stops[0].top;
      const last = stops[stops.length - 1];
      setBlock({ stops, unit, step, top, height: last.top + last.height - top });
      const more = step < steps.length - 1;
      track("line_block_advanced", {
        sentenceCount: stops.length,
        fitMs: performance.now() - began,
        trimmedAtBoundary: !more && stops.length < MAX_SENTENCES,
        splitRemainder: more,
      });
      // Only a step of one stop can be too big, larger ones were measured to fit.
      if (stops.length === 1 && !fits(stops)) track("line_block_single_line_fallback", { viewportHeight: viewportOf(contentRef.current)?.clientHeight });
    },
    [stepsOf, fits, contentRef],
  );

  const enter = useCallback(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (!enabled || !container || !viewport) return;
    const start = firstVisibleAnchor(container, viewport);
    if (!start) {
      setHint("empty");
      return;
    }
    anchor.current = start;
    enteredAt.current = performance.now();
    toggled.current = layoutOf(container, viewport);
    setActive(true);
    setHint("keys");
  }, [contentRef, enabled]);

  const exit = useCallback(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (container && viewport) toggled.current = layoutOf(container, viewport);
    track("reading_mode_exited", { lastIndex: blockRef.current?.stops[0].index, stopCount: units.current.length });
    setActive(false);
    setBlock(null);
    setHint("off");
  }, [contentRef]);

  /** Moves a step forward or back, or jumps to the first or last one. */
  const go = useCallback(
    (to: "next" | "previous" | "first" | "last") => {
      const current = blockRef.current;
      const count = units.current.length;
      if (!current || !count) return;
      let { unit, step } = current;
      if (to === "first") [unit, step] = [0, 0];
      else if (to === "last") [unit, step] = [count - 1, stepsOf(count - 1).length - 1];
      else if (to === "next") {
        if (step < stepsOf(unit).length - 1) step++;
        else if (unit < count - 1) [unit, step] = [unit + 1, 0];
        else return setHint("end");
      } else if (step > 0) step--;
      else if (unit > 0) [unit, step] = [unit - 1, stepsOf(unit - 1).length - 1];
      if (unit === current.unit && step === current.step) return;
      moved.current = { from: current.stops[0].index, at: performance.now() };
      show(unit, step);
    },
    [stepsOf, show],
  );

  const zoom = useCallback(
    (direction: 1 | -1) => {
      const next = clamp(magnification + direction * STEP);
      if (next === magnification) return;
      setMagnification(next);
      saveMagnification(next);
    },
    [magnification],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || dialogOpen()) return;
      if (e.shiftKey && e.key.toLowerCase() === "r") {
        if (!active && !enabled) return;
        e.preventDefault();
        if (active) exit();
        else enter();
        return;
      }
      if (!active) return;
      const steps: Record<string, () => void> = {
        ArrowDown: () => go("next"),
        ArrowUp: () => go("previous"),
        Home: () => go("first"),
        End: () => go("last"),
        "+": () => zoom(1),
        "=": () => zoom(1),
        "-": () => zoom(-1),
        _: () => zoom(-1),
        Escape: exit,
      };
      const step = steps[e.key];
      if (!step) return;
      e.preventDefault();
      // A held key repeats faster than frames are drawn, so at most one move per frame, and nothing is queued.
      if (e.repeat && frame.current) return;
      frame.current = true;
      requestAnimationFrame(() => (frame.current = false));
      step();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, enabled, enter, exit, go, zoom]);

  // Measure the lines, then find the focused content again by block and offset.
  useLayoutEffect(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (!active || !container || !viewport) return;
    const began = performance.now();
    const stops = measureStops(container, viewport);
    measured.current = { width: container.offsetWidth, height: container.offsetHeight };
    units.current = unitsOf(stops);
    partitions.current.clear();
    if (!stops.length) {
      setActive(false);
      setBlock(null);
      setHint("empty");
      return;
    }
    const found = stops[findStop(stops, anchor.current)];
    const unit = units.current.findIndex((list) => list.includes(found));
    const wanted = anchor.current?.position ?? positionOf(found);
    const step = stepsOf(unit).reduce((best, list, i) => (positionOf(list[0]) <= wanted ? i : best), 0);
    show(unit, step);
    if (enteredAt.current !== null) {
      track("reading_mode_entered", { durationMs: performance.now() - enteredAt.current, stopCount: stops.length, magnification });
      enteredAt.current = null;
    } else {
      track("reading_mode_remeasured", { durationMs: performance.now() - began, reason: remeasureReason.current, stopCount: stops.length });
    }
    remeasureReason.current = "layout";
  }, [active, magnification, layoutKey, tick, contentRef, stepsOf, show]);

  // Remember the focused content, so a remeasure can come back to it.
  useLayoutEffect(() => {
    if (!block) return;
    // A remeasure shows the step holding the old position, which must not drift back to the step's start.
    if (moved.current || !anchor.current) anchor.current = anchorOf(block.stops[0]);
    if (moved.current) {
      track("reading_line_moved", {
        durationMs: performance.now() - moved.current.at,
        fromIndex: moved.current.from,
        toIndex: block.stops[0].index,
        kind: block.stops[0].kind,
      });
      moved.current = null;
    }
  }, [block]);

  // Toggling must leave the page exactly as it was. A difference is a bug, so it is reported.
  useLayoutEffect(() => {
    const before = toggled.current;
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (!before || !container || !viewport) return;
    toggled.current = null;
    const after = layoutOf(container, viewport);
    if (after.width !== before.width || after.scrollTop !== before.scrollTop || after.viewportWidth !== before.viewportWidth) {
      track("line_mode_layout_shift_detected", {
        shiftPx: after.scrollTop - before.scrollTop,
        scrollbarChanged: after.viewportWidth !== before.viewportWidth,
      });
    }
  }, [active, contentRef]);

  // Window, font and late content changes move the lines, so measure them again.
  useEffect(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (!active || !container || !viewport) return;
    const remeasure = (reason: string) => {
      remeasureReason.current = reason;
      setTick((n) => n + 1);
    };
    const onFonts = () => remeasure("fonts");
    document.fonts?.addEventListener?.("loadingdone", onFonts);
    let height = viewport.clientHeight;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const resized = viewport.clientHeight !== height;
            height = viewport.clientHeight;
            if (resized || container.offsetWidth !== measured.current.width || container.offsetHeight !== measured.current.height) {
              remeasure("resize");
            }
          });
    observer?.observe(viewport);
    observer?.observe(container);
    return () => {
      document.fonts?.removeEventListener?.("loadingdone", onFonts);
      observer?.disconnect();
    };
  }, [active, contentRef]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), HINT_MS[hint]);
    return () => clearTimeout(timer);
  }, [hint]);

  return {
    active,
    toggle: active ? exit : enter,
    magnification,
    block,
    hint,
    measurerRef,
    /** True while the block on screen is the result of a key press, so the page follows it. */
    followRef: moved,
  };
}

export type LineReading = ReturnType<typeof useLineReading>;
