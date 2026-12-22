/** Where the edit panel goes relative to the passage it edits. All geometry is in client pixels. */

export const PANEL_WIDTH = 320;
export const PANEL_GAP = 16;
/** The text column is never squeezed below this to make room for the panel. */
export const MIN_COLUMN = 420;
/** Space kept between the panel and the window edge it docks to. */
const EDGE = 8;

type Span = { top: number; bottom: number };
type Box = Span & { left: number; right: number };

/** Beside the passage when there is room and the passage can be measured, else the fallback at the top. */
export const canAnchor = (viewportWidth: number, anchorHeight: number) =>
  anchorHeight > 0 && viewportWidth >= MIN_COLUMN + PANEL_WIDTH + PANEL_GAP;

/** The panel's top inside the scrolling sheet: level with the passage, never above the sheet. */
export const anchorTop = (anchor: Span, sheet: Span) => Math.max(0, anchor.top - sheet.top);

/** The side of the page the passage left by, or null while any of it is on screen. */
export function lostEdge(anchor: Span, view: Span): "top" | "bottom" | null {
  if (anchor.bottom <= view.top) return "top";
  return anchor.top >= view.bottom ? "bottom" : null;
}

/**
 * How far to scroll so the passage and the panel level with it are both on screen. 0 when they already are.
 * `offset` is the passage's top measured from the top of the view.
 */
export function revealDelta(offset: number, panelHeight: number, viewHeight: number): number {
  if (offset >= 0 && offset + panelHeight <= viewHeight) return 0;
  return offset - Math.min(viewHeight / 4, Math.max(EDGE, viewHeight - panelHeight - EDGE));
}

export const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
