import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

const MIN_SCALE = 0.25;
const MAX_SCALE = 8;
const STEP = 1.25;

type View = { scale: number; x: number; y: number };
const INITIAL: View = { scale: 1, x: 0, y: 0 };

const clamp = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Zoom `view` by `factor`, keeping the point `(cx, cy)` (relative to the stage center) fixed on screen. */
export function zoomAt(view: View, factor: number, cx = 0, cy = 0): View {
  const scale = clamp(view.scale * factor);
  const k = scale / view.scale;
  return { scale, x: cx - k * (cx - view.x), y: cy - k * (cy - view.y) };
}

export function useDiagramViewer() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>(INITIAL);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const show = () => {
    setView(INITIAL);
    setOpen(true);
  };
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    // Capture phase on window runs before other Escape handlers (such as the ask popup), so only the viewer closes.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, close]);

  useEffect(() => {
    const el = stageRef.current;
    if (!open || !el) return;
    // React wheel listeners are passive, so a native one is needed to stop the page from scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      setView((v) => zoomAt(v, e.deltaY < 0 ? STEP : 1 / STEP, cx, cy));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    drag.current = { x: e.clientX, y: e.clientY };
    setView((v) => ({ ...v, x: v.x + e.clientX - start.x, y: v.y + e.clientY - start.y }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return {
    open,
    view,
    stageRef,
    show,
    close,
    zoomIn: () => setView((v) => zoomAt(v, STEP)),
    zoomOut: () => setView((v) => zoomAt(v, 1 / STEP)),
    reset: () => setView(INITIAL),
    pointer: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
