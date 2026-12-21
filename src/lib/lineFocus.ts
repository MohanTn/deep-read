import { codeLines, mediaItems, NOT_TEXT, ownerOf, rangeFor, textNodes, type LineStop } from "./lineStops";

function textLine(block: HTMLElement, stop: LineStop): HTMLElement | null {
  const range = rangeFor(textNodes(block, NOT_TEXT), stop.startOffset ?? 0, stop.endOffset ?? 0);
  if (!range) return null;
  const owner = ownerOf(range.startContainer, block);
  const host = owner === block ? document.createElement("p") : (owner.cloneNode(false) as HTMLElement);
  host.append(range.cloneContents());
  return host;
}

function codeLine(block: HTMLElement, number: number): HTMLElement | null {
  const pre = block.querySelector("pre");
  const line = pre ? codeLines(pre).find((l) => l.number === number) : undefined;
  const range = pre && line ? rangeFor(textNodes(pre), line.start, line.end) : null;
  if (!pre || !range) return null;
  const host = pre.cloneNode(false) as HTMLElement;
  const code = pre.querySelector("code");
  const inner = code ? (code.cloneNode(false) as HTMLElement) : host;
  inner.append(range.cloneContents());
  if (inner !== host) host.append(inner);
  return host;
}

/** A one row table that keeps the column headers above the row. */
function tableRow(block: HTMLElement, itemIndex: number): HTMLElement | null {
  const row = [...block.querySelectorAll("tr")][itemIndex];
  if (!row) return null;
  const table = document.createElement("table");
  const head = row.closest("table")?.tHead;
  if (head && !head.contains(row)) table.append(head.cloneNode(true));
  const body = document.createElement("tbody");
  body.append(row.cloneNode(true));
  table.append(body);
  return table;
}

/**
 * A copy of one stop, built from the already rendered and sanitised page content, never from markup strings.
 * The caller marks it hidden from assistive technology.
 */
export function buildFocusLine(block: HTMLElement, stop: LineStop): HTMLElement | null {
  switch (stop.kind) {
    case "text":
      return textLine(block, stop);
    case "codeLine":
      return codeLine(block, stop.itemIndex ?? 0);
    case "table":
      return (block.querySelector("table")?.cloneNode(true) as HTMLElement | undefined) ?? null;
    case "tableRow":
      return tableRow(block, stop.itemIndex ?? 0);
    case "media":
      return (mediaItems(block)[stop.itemIndex ?? 0]?.cloneNode(true) as HTMLElement | undefined) ?? null;
  }
}
