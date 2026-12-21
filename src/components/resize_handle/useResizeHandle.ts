import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const KEY_STEP = 16;

type Args = {
  /** Which panel the handle sizes. Dragging toward the page grows a left panel and shrinks a right one. */
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  onResize: (width: number) => void;
  onToggle: () => void;
};

export function useResizeHandle({ side, width, min, max, onResize, onToggle }: Args) {
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; width: number } | null>(null);
  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)));
  const sign = side === "left" ? 1 : -1;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    start.current = { x: e.clientX, width };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    // Stops the drag from selecting document text, which would pop up the Ask toolbar.
    document.body.style.userSelect = "none";
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    onResize(clamp(start.current.width + sign * (e.clientX - start.current.x)));
  };

  const endDrag = () => {
    start.current = null;
    setDragging(false);
    document.body.style.userSelect = "";
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const grow = side === "left" ? "ArrowRight" : "ArrowLeft";
    const shrink = side === "left" ? "ArrowLeft" : "ArrowRight";
    let next: number | null = null;
    if (e.key === grow) next = width + KEY_STEP;
    else if (e.key === shrink) next = width - KEY_STEP;
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    else if (e.key === "Enter") {
      e.preventDefault();
      onToggle();
      return;
    }
    if (next === null) return;
    e.preventDefault();
    onResize(clamp(next));
  };

  return {
    dragging,
    grip: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, onKeyDown },
  };
}
