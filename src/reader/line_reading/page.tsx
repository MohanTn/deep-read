import { useLayoutEffect, useRef, type RefObject } from "react";
import { t } from "../../I18n";
import { buildFocusLine } from "../../lib/lineFocus";
import type { ReaderFont } from "../text_settings/useTextSettings";
import { Announce, Focus, Hint, Live, Measurer } from "./styledComponents";
import { FIT_HEIGHT, type LineReading } from "./useLineReading";

type Props = {
  reading: LineReading;
  /** The page column the lines were measured in. */
  container: RefObject<HTMLElement | null>;
  scale: number;
  font: ReaderFont;
};

/**
 * A whole table or an oversize block is shrunk until it fits the window height, but never below the normal text size.
 * Wrapping changes the height as the text shrinks, so it is measured again a few times.
 */
function fitToWindow(el: HTMLElement, room: number, magnification: number) {
  let factor = 1;
  for (let i = 0; i < 4 && room > 0 && el.offsetHeight > room && factor > 1 / magnification; i++) {
    factor = Math.max(1 / magnification, (factor * room) / el.offsetHeight);
    el.style.setProperty("--fit", String(factor));
  }
}

/** The block's text for a screen reader, with list items and table rows kept apart. */
const spoken = (el: HTMLElement) => {
  const parts = el.querySelectorAll("li, tr");
  return [...(parts.length ? parts : [el])].map((part) => part.textContent?.trim()).join(" ");
};

/** The enlarged block, drawn over the dimmed page at the focused content's position, and the key hint. */
export default function LineReadingView({ reading, container, scale, font }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const announce = useRef<HTMLDivElement>(null);
  const { block, magnification, followRef } = reading;

  useLayoutEffect(() => {
    const el = host.current;
    const viewport = container.current?.closest<HTMLElement>("[data-reader-viewport]");
    if (!block && announce.current) announce.current.textContent = "";
    if (!el || !block || !viewport) return;
    const first = block.stops[0];
    const source = container.current?.querySelector<HTMLElement>(`[data-block-index="${first.blockIndex}"]`);
    const copy = source ? buildFocusLine(source, first, block.stops[block.stops.length - 1]) : null;
    el.replaceChildren(...(copy ? [copy] : []));
    // One update per block, so it is announced as a unit.
    if (announce.current) announce.current.textContent = copy ? spoken(copy) : "";
    el.style.removeProperty("--fit");
    const view = viewport.clientHeight;
    if (first.kind === "table" || first.kind === "text") fitToWindow(el, view * FIT_HEIGHT, magnification);
    const centre = block.top + block.height / 2;
    const offScreen = centre < viewport.scrollTop || centre > viewport.scrollTop + view;
    // Turning the mode on leaves the page where it is. Only a key press or a lost block scrolls it.
    if (followRef.current || offScreen) viewport.scrollTop = centre - view / 2;
    const height = el.offsetHeight;
    const lowest = viewport.scrollTop + view - height;
    el.style.top = `${Math.max(0, viewport.scrollTop, Math.min(centre - height / 2, lowest))}px`;
    // A row that is still too tall scrolls inside its frame.
    const tall = view > 0 && height > view;
    el.style.maxHeight = tall ? `${view}px` : "";
    el.style.overflowY = tall ? "auto" : "";
    el.style.pointerEvents = tall ? "auto" : "";
  }, [block, container, magnification, followRef]);

  return (
    <>
      {reading.active && <Focus ref={host} aria-hidden="true" inert $scale={scale} $font={font} $magnification={magnification} />}
      {reading.active && <Measurer ref={reading.measurerRef} aria-hidden="true" inert $scale={scale} $font={font} $magnification={magnification} />}
      <Announce ref={announce} aria-live="polite" />
      <Live role="status">{reading.hint && <Hint key={reading.hint}>{t.reading.hints[reading.hint]}</Hint>}</Live>
    </>
  );
}
