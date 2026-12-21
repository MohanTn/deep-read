import { useLayoutEffect, useRef, type RefObject } from "react";
import { t } from "../../I18n";
import { buildFocusLine } from "../../lib/lineFocus";
import type { ReaderFont } from "../text_settings/useTextSettings";
import { Focus, Hint, Live } from "./styledComponents";
import type { LineReading } from "./useLineReading";

type Props = {
  reading: LineReading;
  /** The page column the lines were measured in. */
  container: RefObject<HTMLElement | null>;
  scale: number;
  font: ReaderFont;
};

/** Share of the window height the enlarged table may use, with room left for its frame. */
const FIT_HEIGHT = 0.9;

/**
 * A whole table or sentence is shrunk until it fits the window height, but never below the normal text size.
 * Wrapping changes the height as the text shrinks, so it is measured again a few times.
 */
function fitToWindow(el: HTMLElement, container: HTMLElement | null, magnification: number) {
  const room = (container?.closest<HTMLElement>("[data-reader-viewport]")?.clientHeight ?? 0) * FIT_HEIGHT;
  let factor = 1;
  for (let i = 0; i < 4 && room > 0 && el.offsetHeight > room && factor > 1 / magnification; i++) {
    factor = Math.max(1 / magnification, (factor * room) / el.offsetHeight);
    el.style.setProperty("--fit", String(factor));
  }
}

/** The enlarged line, drawn over the dimmed page at the focused line's position, and the key hint. */
export default function LineReadingView({ reading, container, scale, font }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const { stop } = reading;

  useLayoutEffect(() => {
    const el = host.current;
    if (!el || !stop) return;
    const block = container.current?.querySelector<HTMLElement>(`[data-block-index="${stop.blockIndex}"]`);
    const line = block ? buildFocusLine(block, stop) : null;
    el.replaceChildren(...(line ? [line] : []));
    el.style.removeProperty("--fit");
    if (stop.kind === "table" || stop.kind === "text") fitToWindow(el, container.current, reading.magnification);
    el.style.top =`${Math.max(0, stop.top + stop.height / 2 - el.offsetHeight / 2)}px`;
  }, [stop, container, reading.magnification]);

  return (
    <>
      {stop && <Focus ref={host} aria-hidden="true" inert $scale={scale} $font={font} $magnification={reading.magnification} />}
      <Live role="status">{reading.hint && <Hint key={reading.hint}>{t.reading.hints[reading.hint]}</Hint>}</Live>
    </>
  );
}
