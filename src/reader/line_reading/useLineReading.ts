import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { anchorOf, findStop, firstVisibleAnchor, measureStops, scrollToAnchor, type Anchor, type LineStop } from "../../lib/lineStops";

const KEY = "deep-read:reading";
export const MIN_MAGNIFICATION = 1.4;
export const MAX_MAGNIFICATION = 3;
export const DEFAULT_MAGNIFICATION = 1.8;
const STEP = 0.2;
/** Space kept free on each side of the enlarged line. */
export const SIDE_PADDING = 24;
/** The enlarged line is at most this share of the window, so font rounding never clips it. */
const FIT = 0.98;

export type ReadingHint = "keys" | "end" | "empty" | "off";
const HINT_MS: Record<ReadingHint, number> = { keys: 4000, end: 2000, empty: 3000, off: 2000 };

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

/** Local diagnostics for development. Never sent anywhere and never carries document text. */
function track(name: string, detail: Record<string, unknown>) {
  window.dispatchEvent(new CustomEvent(`deep-read:${name}`, { detail }));
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  return target.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset"].includes((target as HTMLInputElement).type);
}

const dialogOpen = () => document.querySelector("dialog[open], [role='dialog'][aria-modal='true']") !== null;

const viewportOf = (container: HTMLElement | null) => container?.closest<HTMLElement>("[data-reader-viewport]") ?? null;

/**
 * Line reading mode. One line of the page is enlarged and the rest dimmed, the arrow keys move it.
 * Lines are measured from the rendered page, so they follow the real wrapping at the current width.
 */
export function useLineReading({ contentRef, enabled, layoutKey }: Args) {
  const [active, setActive] = useState(false);
  const [magnification, setMagnification] = useState(loadMagnification);
  const [available, setAvailable] = useState(0);
  const [read, setRead] = useState<{ stops: LineStop[]; index: number }>({ stops: [], index: 0 });
  const [hint, setHint] = useState<ReadingHint | null>(null);
  const [tick, setTick] = useState(0);
  /** The focused content, kept across rewraps. Updated every time focus moves. */
  const anchor = useRef<Anchor | null>(null);
  /** Page size at the last measure, so the resize observer ignores changes that measuring caused. */
  const measured = useRef({ width: 0, height: 0 });
  const enteredAt = useRef<number | null>(null);
  const moved = useRef<{ from: number; at: number } | null>(null);
  const remeasureReason = useRef("layout");
  const leaving = useRef<Anchor | null>(null);
  const frame = useRef(false);
  const readRef = useRef(read);
  readRef.current = read;

  const stop = active ? read.stops[read.index] : undefined;
  /** Text wraps at this width so the enlarged line, at magnification times its width, still fits the window. */
  const column = active && available > 0 ? Math.floor((available / magnification) * FIT) : 0;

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
    setAvailable(viewport.clientWidth - 2 * SIDE_PADDING);
    setActive(true);
    setHint("keys");
  }, [contentRef, enabled]);

  const exit = useCallback(() => {
    leaving.current = anchor.current;
    track("reading_mode_exited", { lastIndex: readRef.current.index, stopCount: readRef.current.stops.length });
    setActive(false);
    setRead({ stops: [], index: 0 });
    setHint("off");
  }, []);

  const go = useCallback((target: number) => {
    const { stops, index } = readRef.current;
    const next = Math.min(stops.length - 1, Math.max(0, target));
    if (next === index) {
      if (target > index) setHint("end");
      return;
    }
    moved.current = { from: index, at: performance.now() };
    setRead({ stops, index: next });
  }, []);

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
      const { index, stops } = readRef.current;
      const steps: Record<string, () => void> = {
        ArrowDown: () => go(index + 1),
        ArrowUp: () => go(index - 1),
        Home: () => go(0),
        End: () => go(stops.length - 1),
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

  // Measure after the column has narrowed, then find the focused content again by block and offset.
  useLayoutEffect(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (!active || !container || !viewport) return;
    const began = performance.now();
    const stops = measureStops(container, viewport);
    measured.current = { width: container.offsetWidth, height: container.offsetHeight };
    if (!stops.length) {
      setActive(false);
      setRead({ stops: [], index: 0 });
      setHint("empty");
      return;
    }
    setRead({ stops, index: findStop(stops, anchor.current) });
    if (enteredAt.current !== null) {
      track("reading_mode_entered", { durationMs: performance.now() - enteredAt.current, stopCount: stops.length, magnification });
      enteredAt.current = null;
    } else {
      track("reading_mode_remeasured", { durationMs: performance.now() - began, reason: remeasureReason.current, stopCount: stops.length });
    }
    remeasureReason.current = "layout";
    // eslint-disable-next-line react-hooks/exhaustive-deps -- magnification only labels the event, column carries its effect
  }, [active, column, layoutKey, tick, contentRef]);

  // Follow the focused line: remember it and keep it near the vertical centre of the page.
  useLayoutEffect(() => {
    const viewport = viewportOf(contentRef.current);
    if (!stop || !viewport) return;
    anchor.current = anchorOf(stop);
    viewport.scrollTop = stop.top + stop.height / 2 - viewport.clientHeight / 2;
    if (moved.current) {
      track("reading_line_moved", {
        durationMs: performance.now() - moved.current.at,
        fromIndex: moved.current.from,
        toIndex: stop.index,
        kind: stop.kind,
      });
      moved.current = null;
    }
  }, [stop, contentRef]);

  // Back in the normal layout, bring the reader's line into view.
  useLayoutEffect(() => {
    const container = contentRef.current;
    const viewport = viewportOf(container);
    if (active || !leaving.current || !container || !viewport) return;
    scrollToAnchor(container, viewport, leaving.current);
    leaving.current = null;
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
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            setAvailable(viewport.clientWidth - 2 * SIDE_PADDING);
            if (container.offsetWidth !== measured.current.width || container.offsetHeight !== measured.current.height) remeasure("resize");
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
    column,
    stop,
    hint,
  };
}

export type LineReading = ReturnType<typeof useLineReading>;
