import { codeLines, listItemOf, mediaItems, NOT_TEXT, rangeFor, TEXT_OWNER, textNodes, type LineStop } from "./lineStops";

/** The sentences from `first` to `last`, inside a shallow copy of the element that holds all of them. */
function textBlock(block: HTMLElement, first: LineStop, last: LineStop): HTMLElement | null {
  const range = rangeFor(textNodes(block, NOT_TEXT), first.startOffset ?? 0, last.endOffset ?? 0);
  if (!range) return null;
  const common = range.commonAncestorContainer;
  const element = common instanceof Element ? common : common.parentElement;
  const owner = element?.closest(`${TEXT_OWNER}, ul, ol`);
  const box = owner && block.contains(owner) && owner !== block ? owner : null;
  const host = box ? (box.cloneNode(false) as HTMLElement) : document.createElement("p");
  host.append(range.cloneContents());
  // A numbered list that starts part way down keeps its numbers.
  if (box instanceof HTMLOListElement && host instanceof HTMLOListElement) {
    const start = range.startContainer.parentElement;
    const at = start ? (listItemOf(start, block)?.index ?? 0) : 0;
    host.start = box.start + at;
  }
  return host;
}

function code(block: HTMLElement, from: number, to: number): HTMLElement | null {
  const pre = block.querySelector("pre");
  const lines = pre ? codeLines(pre).filter((l) => l.number >= from && l.number <= to) : [];
  const range = pre && lines.length ? rangeFor(textNodes(pre), lines[0].start, lines[lines.length - 1].end) : null;
  if (!pre || !range) return null;
  const host = pre.cloneNode(false) as HTMLElement;
  const inner = pre.querySelector("code");
  const body = inner ? (inner.cloneNode(false) as HTMLElement) : host;
  body.append(range.cloneContents());
  if (body !== host) host.append(body);
  return host;
}

/** Holds a table's columns at these widths, so a row keeps its height whichever other rows are shown. */
function pinColumns(table: HTMLElement, widths: number[]) {
  const group = document.createElement("colgroup");
  for (const width of widths) group.appendChild(document.createElement("col")).style.width = `${width}px`;
  table.prepend(group);
  table.style.tableLayout = "fixed";
  table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`;
}

/** A small table that keeps the column headers above the rows. */
function tableRows(block: HTMLElement, from: number, to: number, columns?: number[]): HTMLElement | null {
  const rows = [...block.querySelectorAll("tr")].slice(from, to + 1);
  if (!rows.length) return null;
  const table = document.createElement("table");
  const head = rows[0].closest("table")?.tHead;
  if (head && !head.contains(rows[0])) table.append(head.cloneNode(true));
  const body = document.createElement("tbody");
  body.append(...rows.map((row) => row.cloneNode(true)));
  table.append(body);
  if (columns) pinColumns(table, columns);
  return table;
}

/**
 * A copy of the stops from `first` to `last` of one unit, built from the already rendered and sanitised page
 * content, never from markup strings. The caller marks it hidden from assistive technology.
 */
export function buildFocusLine(block: HTMLElement, first: LineStop, last: LineStop = first): HTMLElement | null {
  switch (first.kind) {
    case "text":
      return textBlock(block, first, last);
    case "codeLine":
      return code(block, first.itemIndex ?? 0, last.itemIndex ?? 0);
    case "table":
      return (block.querySelector("table")?.cloneNode(true) as HTMLElement | undefined) ?? null;
    case "tableRow":
      return tableRows(block, first.itemIndex ?? 0, last.itemIndex ?? 0, first.columns);
    case "media":
      return (mediaItems(block)[first.itemIndex ?? 0]?.cloneNode(true) as HTMLElement | undefined) ?? null;
  }
}
