import type { Tokens } from "marked";
import type { Block } from "./blocks";

export type Heading = {
  /** Block index of the heading. */
  index: number;
  depth: number;
  text: string;
  /** Stable across edits that do not touch the heading itself, used as the collapse key. */
  key: string;
  /** Last block index that belongs to this heading's section. */
  end: number;
};

export function headingsOf(blocks: Block[]): Heading[] {
  const heads = blocks
    .filter((b) => b.token.type === "heading")
    .map((b) => {
      const token = b.token as Tokens.Heading;
      return { index: b.index, depth: token.depth, text: token.text, key: b.raw, end: blocks.length - 1 };
    });
  // A section runs until the next heading of the same or a higher level.
  heads.forEach((h, i) => {
    const next = heads.slice(i + 1).find((n) => n.depth <= h.depth);
    if (next) h.end = next.index - 1;
  });
  return heads;
}

/** Block indices hidden because they sit inside a collapsed section. Collapsed headings themselves stay visible. */
export function hiddenBlocks(headings: Heading[], collapsed: ReadonlySet<string>): Set<number> {
  const hidden = new Set<number>();
  for (const h of headings) {
    if (!collapsed.has(h.key) || hidden.has(h.index)) continue;
    for (let i = h.index + 1; i <= h.end; i++) hidden.add(i);
  }
  return hidden;
}

/** The document title: the only heading at the top level, such as a single `#` line. It is not a foldable section. */
export function titleOf(headings: Heading[]): Heading | undefined {
  const top = Math.min(...headings.map((h) => h.depth));
  const atTop = headings.filter((h) => h.depth === top);
  return atTop.length === 1 ? atTop[0] : undefined;
}

/** Headings a "collapse all" folds: every section with content below the top level title. */
export function collapsibleKeys(headings: Heading[]): string[] {
  const title = titleOf(headings);
  return headings.filter((h) => h.end > h.index && h !== title).map((h) => h.key);
}

/** Keys of the headings whose sections contain `index`, so they can be expanded to reveal it. */
export function ancestorKeys(headings: Heading[], index: number): string[] {
  return headings.filter((h) => h.index < index && h.end >= index).map((h) => h.key);
}
