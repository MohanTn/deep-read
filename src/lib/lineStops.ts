export type LineKind = "text" | "table" | "tableRow" | "codeLine" | "media";

/** One place the reader can stop: a wrapped text row, table row, code line or media item. */
export type LineStop = {
  index: number;
  kind: LineKind;
  blockIndex: number;
  /** Table row and code line number or media order within the block. */
  itemIndex?: number;
  /** Table rows only, pixel widths that hold the columns still from step to step. */
  columns?: number[];
  /** Text stops only, character range within the block's text. */
  startOffset?: number;
  endOffset?: number;
  /** Pixels from the top of the scrolling page, before magnification. */
  top: number;
  height: number;
  /** The structural unit the stop belongs to, such as one paragraph, list, table or code block. */
  unit: string;
  /** Position within the unit. Stops sharing it are one item and stay together when it fits. */
  item: number;
  /** Set on the stops of a list, whose items are cloned with their bullets. */
  list?: boolean;
  /** Set on sentences outside lists, tables and code, a block of them is capped. */
  prose?: boolean;
  /** Wrapped rows of a text stop that has more than one, used when the sentence does not fit enlarged. */
  rows?: { startOffset: number; endOffset: number; top: number; height: number }[];
};

/** Identifies the same content after a rewrap, a row number alone cannot because rows move with the width. */
export type Anchor = { blockIndex: number; kind: LineKind; position: number };

type Measured = Omit<LineStop, "index" | "blockIndex">;
type Piece = { top: number; bottom: number; start: number; end: number };

/** Elements that own a run of wrapped text, so rows of different paragraphs or list items never merge. */
export const TEXT_OWNER = "p, h1, h2, h3, h4, h5, h6, li, blockquote, dd, dt, figcaption";
/** Content that is a stop of another kind, or not text at all. */
export const NOT_TEXT = "pre, table, button, svg, iframe, script, style, [role='img']";
const MEDIA = "img, iframe, svg, [role='img']";

const SELECTOR = "[data-block-index]";

export const positionOf = (stop: Pick<LineStop, "kind" | "itemIndex" | "startOffset">) =>
  stop.kind === "text" ? (stop.startOffset ?? 0) : (stop.itemIndex ?? 0);

export const anchorOf = (stop: LineStop): Anchor => ({ blockIndex: stop.blockIndex, kind: stop.kind, position: positionOf(stop) });

const verticalOverlap = (a: { top: number; bottom: number }, b: { top: number; bottom: number }) =>
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 * Math.min(a.bottom - a.top, b.bottom - b.top);

/** Merge word boxes in reading order into visual rows. Mixed fonts and inline code join a row by vertical overlap. */
export function groupRows(pieces: Piece[]): Piece[] {
  const rows: Piece[] = [];
  for (const piece of pieces) {
    const row = rows[rows.length - 1];
    if (row && verticalOverlap(row, piece)) {
      row.top = Math.min(row.top, piece.top);
      row.bottom = Math.max(row.bottom, piece.bottom);
      row.end = Math.max(row.end, piece.end);
    } else {
      rows.push({ ...piece });
    }
  }
  return rows;
}

/** Text nodes under `root` in reading order. Offsets used everywhere count only these nodes. */
export function textNodes(root: Element, skip?: string): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (skip && node.parentElement?.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

/** The DOM range for a character range over `nodes`. */
export function rangeFor(nodes: Text[], start: number, end: number): Range | null {
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (const node of nodes) {
    const next = offset + node.data.length;
    if (!started && start < next) {
      range.setStart(node, start - offset);
      started = true;
    }
    if (started && end <= next) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset = next;
  }
  return null;
}

export function ownerOf(node: Node, block: HTMLElement): Element {
  const owner = node.parentElement?.closest(TEXT_OWNER);
  return owner && block.contains(owner) ? owner : block;
}

export function mediaItems(block: HTMLElement): Element[] {
  return [...block.querySelectorAll(MEDIA)].filter((item) => {
    if (item.closest("button")) return false;
    const outer = item.parentElement?.closest(MEDIA);
    return !outer || !block.contains(outer);
  });
}

export function codeLines(pre: Element): { number: number; start: number; end: number }[] {
  const lines: { number: number; start: number; end: number }[] = [];
  let at = 0;
  (pre.textContent ?? "").split("\n").forEach((text, number) => {
    if (text.trim()) lines.push({ number, start: at, end: at + text.length });
    at += text.length + 1;
  });
  return lines;
}

/** Document-space origin: subtract it from a client rect's top to get pixels from the top of the scrolling page. */
const originOf = (viewport: HTMLElement) => viewport.getBoundingClientRect().top - viewport.scrollTop;

/** Share of the window height a whole table may use. A taller table is read row by row instead. */
const TABLE_ROOM = 0.8;
const roomOf = (viewport: HTMLElement) => viewport.clientHeight * TABLE_ROOM;

/** A sentence longer than this many wrapped rows is split at a row end, so it still fits the window when enlarged. */
const MAX_SENTENCE_ROWS = 6;

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "sentence" }) : null;

/** Character ranges of the sentences in `text`, without the whitespace between them. */
export function sentenceRanges(text: string): { start: number; end: number }[] {
  const parts = segmenter
    ? Array.from(segmenter.segment(text), (s) => ({ index: s.index, text: s.segment }))
    : [...text.matchAll(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g)].map((m) => ({ index: m.index, text: m[0] }));
  return parts.flatMap(({ index, text: part }) => {
    const start = index + part.length - part.trimStart().length;
    const body = part.trim();
    return body ? [{ start, end: start + body.length }] : [];
  });
}

const LIST = "ul, ol";

/** The outermost list inside `block` holding `el`, and which of its items does. Null outside lists. */
export function listItemOf(el: Element, block: Element): { list: Element; index: number } | null {
  let list: Element | null = null;
  for (let at = el.closest(LIST); at && block.contains(at); at = at.parentElement?.closest(LIST) ?? null) list = at;
  if (!list) return null;
  const index = [...list.children].findIndex((item) => item.contains(el));
  return index < 0 ? null : { list, index };
}

/** One stop per sentence, so a single key press finishes it. The sentence may wrap over several rows. */
function textStops(block: HTMLElement, origin: number): Measured[] {
  const range = document.createRange();
  const stops: Measured[] = [];
  let group: { start: number; text: string; pieces: Piece[]; owner: Element } | null = null;
  const lists: Element[] = [];
  let paragraphs = 0;
  const flush = () => {
    if (!group) return;
    let next = 0;
    let sentenceIndex = 0;
    const item = listItemOf(group.owner, block);
    if (item && !lists.includes(item.list)) lists.push(item.list);
    const paragraph = item ? 0 : paragraphs++;
    const unitOf = () =>
      item
        ? { unit: `list${lists.indexOf(item.list)}`, item: item.index, list: true }
        : { unit: `text${paragraph}`, item: sentenceIndex++, prose: true };
    for (const sentence of sentenceRanges(group.text)) {
      const from = group.start + sentence.start;
      const to = group.start + sentence.end;
      while (next < group.pieces.length && group.pieces[next].start < from) next++;
      const inside: Piece[] = [];
      while (next < group.pieces.length && group.pieces[next].end <= to) inside.push(group.pieces[next++]);
      const rows = groupRows(inside);
      for (let i = 0; i < rows.length; i += MAX_SENTENCE_ROWS) {
        const chunk = rows.slice(i, i + MAX_SENTENCE_ROWS);
        const first = chunk[0];
        const last = chunk[chunk.length - 1];
        const parts =
          chunk.length > 1
            ? chunk.map((row) => ({ startOffset: row.start, endOffset: row.end, top: row.top - origin, height: row.bottom - row.top }))
            : undefined;
        stops.push({
          kind: "text",
          startOffset: first.start,
          endOffset: last.end,
          top: first.top - origin,
          height: last.bottom - first.top,
          ...unitOf(),
          ...(parts && { rows: parts }),
        });
      }
    }
    group = null;
  };
  let offset = 0;
  let owner: Element | null = null;
  for (const node of textNodes(block, NOT_TEXT)) {
    const nodeOwner = ownerOf(node, block);
    if (nodeOwner !== owner || !group) {
      flush();
      owner = nodeOwner;
      group = { start: offset, text: "", pieces: [], owner: nodeOwner };
    }
    group.text += node.data;
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.height > 0) group.pieces.push({ top: rect.top, bottom: rect.bottom, start: offset + word.index, end: offset + word.index + word[0].length });
      }
    }
    offset += node.data.length;
  }
  flush();
  return stops;
}

/** A table that fits the window is one stop, so its rows are read together. A taller one has a stop per row. */
function tableStops(block: HTMLElement, origin: number, room: number): Measured[] {
  const whole = block.querySelector("table")?.getBoundingClientRect();
  if (whole && whole.height > 0 && whole.height <= room) {
    return [{ kind: "table", itemIndex: 0, top: whole.top - origin, height: whole.height, unit: "table", item: 0 }];
  }
  const rows = [...block.querySelectorAll("tr")];
  const body = rows.filter((row) => !row.closest("thead"));
  return (body.length ? body : rows).flatMap((row) => {
    const rect = row.getBoundingClientRect();
    const at = rows.indexOf(row);
    return rect.height > 0 ? [{ kind: "tableRow" as const, itemIndex: at, top: rect.top - origin, height: rect.height, unit: "table", item: at }] : [];
  });
}

function codeStops(block: HTMLElement, origin: number): Measured[] {
  const pre = block.querySelector("pre");
  if (!pre) return [];
  const nodes = textNodes(pre);
  return codeLines(pre).flatMap((line) => {
    const rects = Array.from(rangeFor(nodes, line.start, line.end)?.getClientRects() ?? []).filter((r) => r.height > 0);
    if (!rects.length) return [];
    const top = Math.min(...rects.map((r) => r.top));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return [{ kind: "codeLine" as const, itemIndex: line.number, top: top - origin, height: bottom - top, unit: "code", item: line.number }];
  });
}

function mediaStops(block: HTMLElement, origin: number): Measured[] {
  return mediaItems(block).flatMap((item, itemIndex) => {
    const rect = item.getBoundingClientRect();
    return rect.height > 0
      ? [{ kind: "media" as const, itemIndex, top: rect.top - origin, height: rect.height, unit: `media${itemIndex}`, item: itemIndex }]
      : [];
  });
}

export function measureBlock(block: HTMLElement, origin: number, room: number): Measured[] {
  return [...textStops(block, origin), ...tableStops(block, origin, room), ...codeStops(block, origin), ...mediaStops(block, origin)].sort(
    (a, b) => a.top - b.top,
  );
}

/** Every stop of the rendered blocks in reading order. Collapsed sections are not rendered, so they have none. */
export function measureStops(container: HTMLElement, viewport: HTMLElement): LineStop[] {
  const origin = originOf(viewport);
  const room = roomOf(viewport);
  const stops: LineStop[] = [];
  for (const block of container.querySelectorAll<HTMLElement>(SELECTOR)) {
    const blockIndex = Number(block.dataset.blockIndex);
    for (const stop of measureBlock(block, origin, room)) stops.push({ ...stop, blockIndex, index: stops.length });
  }
  return stops;
}

/** Index in `stops` of the last stop of the same kind that starts at or before the anchor, else the first one. */
function pick(stops: Pick<LineStop, "kind" | "itemIndex" | "startOffset">[], anchor: Anchor): number {
  let best = 0;
  stops.forEach((stop, i) => {
    if (stop.kind === anchor.kind && positionOf(stop) <= anchor.position) best = i;
  });
  return best;
}

/** The stop that holds the anchor, or the nearest block's stop when that content is gone. Returns 0 for no stops. */
export function findStop(stops: LineStop[], anchor: Anchor | null): number {
  if (!anchor || !stops.length) return 0;
  let lo = 0;
  let hi = stops.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (stops[mid].blockIndex < anchor.blockIndex) lo = mid + 1;
    else hi = mid;
  }
  if (lo < stops.length && stops[lo].blockIndex === anchor.blockIndex) {
    let end = lo;
    while (end < stops.length && stops[end].blockIndex === anchor.blockIndex) end++;
    return lo + pick(stops.slice(lo, end), anchor);
  }
  if (lo === stops.length) return lo - 1;
  if (lo === 0) return 0;
  return anchor.blockIndex - stops[lo - 1].blockIndex < stops[lo].blockIndex - anchor.blockIndex ? lo - 1 : lo;
}

/** The first stop that is fully on screen, measured before the column narrows. Only blocks from the top of the view are measured. */
export function firstVisibleAnchor(container: HTMLElement, viewport: HTMLElement): Anchor | null {
  const origin = originOf(viewport);
  const room = roomOf(viewport);
  const top = viewport.scrollTop;
  let partial: Anchor | null = null;
  for (const block of container.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (block.getBoundingClientRect().bottom - origin < top) continue;
    const blockIndex = Number(block.dataset.blockIndex);
    for (const stop of measureBlock(block, origin, room)) {
      const anchor = { blockIndex, kind: stop.kind, position: positionOf(stop) };
      if (stop.top >= top - 1) return anchor;
      partial ??= anchor;
    }
  }
  return partial;
}

