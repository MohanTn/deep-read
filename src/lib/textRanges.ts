/** Curly quotes and dashes the agent may type differently from the page. One character each, so offsets stay aligned. */
const FOLD: Record<string, string> = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", " ": " " };

const fold = (ch: string) => FOLD[ch] ?? ch;

/** Collapse whitespace runs and fold quotes, the same way the page text is read. */
export function normalizeText(text: string): string {
  return [...text.trim()].map(fold).join("").replace(/\s+/g, " ");
}

/**
 * Find every occurrence of `needle` in the text under `root`, across element boundaries (bold, links, ...).
 * Whitespace differences and curly quotes are ignored. Returns DOM ranges, ready for CSS highlights.
 */
export function findTextRanges(root: Node, needle: string): Range[] {
  const target = normalizeText(needle);
  if (!target) return [];
  const doc = root.ownerDocument ?? document;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = "";
  const map: { node: Text; offset: number }[] = [];
  let block: Element | null | undefined;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    // Fold arrows and other buttons are not part of the text.
    if (node.parentElement?.closest("button")) continue;
    const host = node.parentElement?.closest("[data-block-index]");
    // The page has no whitespace between blocks, but text selected across them does.
    if (host !== block && text !== "" && !text.endsWith(" ")) {
      text += " ";
      map.push({ node, offset: 0 });
    }
    block = host;
    for (let i = 0; i < node.data.length; i++) {
      const ch = fold(node.data[i]);
      if (/\s/.test(ch)) {
        if (text === "" || text.endsWith(" ")) continue;
        text += " ";
      } else text += ch;
      map.push({ node, offset: i });
    }
  }
  const ranges: Range[] = [];
  for (let at = text.indexOf(target); at >= 0; at = text.indexOf(target, at + target.length)) {
    const start = map[at];
    const end = map[at + target.length - 1];
    const range = doc.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    ranges.push(range);
  }
  return ranges;
}
