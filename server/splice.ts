import { createHash } from "node:crypto";
import { Lexer } from "marked";

export type BlockType = "heading" | "paragraph" | "list" | "table" | "code" | "quote" | "other";

/** A top-level markdown block. `end` is exclusive and excludes trailing blank lines. */
export type SourceBlock = { id: string; type: BlockType; start: number; end: number; depth?: number };

export type OperationKind = "replace" | "insertAfter" | "delete";

/** One change to a block. `find`, when given, narrows a replace to one exact match inside the block. */
export type Operation = {
  blockId: string;
  kind: OperationKind;
  find?: string;
  newText?: string;
  /** "section" widens a replace from the heading block to its whole section, subsections included. */
  span?: "block" | "section";
};

/** A resolved change: the base source bytes start..end (end exclusive) become `text`. */
export type Edit = { start: number; end: number; text: string };

export class SpliceError extends Error {
  readonly code: "VALIDATION_FAILED" | "SPLIT_FAILED";
  constructor(message: string, code: SpliceError["code"] = "VALIDATION_FAILED") {
    super(message);
    this.code = code;
  }
}

export const hashOf = (content: string) => `sha256-${createHash("sha256").update(content).digest("hex")}`;

const TYPES: Record<string, BlockType> = {
  heading: "heading",
  paragraph: "paragraph",
  list: "list",
  table: "table",
  code: "code",
  blockquote: "quote",
};

/**
 * Split markdown into addressable blocks without changing the source.
 * Throws when the lexer's pieces do not join back to the exact source, so no edit is built on a wrong map.
 */
export function splitSource(source: string): SourceBlock[] {
  const tokens = Lexer.lex(source);
  if (tokens.map((t) => t.raw).join("") !== source) {
    throw new SpliceError("The document cannot be split safely (line endings or markup the parser rewrites).", "SPLIT_FAILED");
  }
  const blocks: SourceBlock[] = [];
  let offset = 0;
  for (const token of tokens) {
    const start = offset;
    offset += token.raw.length;
    // Same blocks the reader shows, so a block's id is `b` plus its index in the page.
    if (token.type === "space" || token.type === "def") continue;
    const end = start + token.raw.trimEnd().length;
    blocks.push({
      id: `b${blocks.length}`,
      type: TYPES[token.type] ?? "other",
      start,
      end,
      depth: token.type === "heading" ? token.depth : undefined,
    });
  }
  return blocks;
}

const blockById = (blocks: SourceBlock[], id: string) => {
  const block = blocks.find((b) => b.id === id);
  if (!block) throw new SpliceError(`Block does not exist: ${id}`);
  return block;
};

/** A section runs from its heading to the next heading of the same or higher level, subsections included. */
export function sectionRange(blocks: SourceBlock[], headingId: string): { start: number; end: number; blocks: SourceBlock[] } {
  const heading = blockById(blocks, headingId);
  if (heading.type !== "heading" || !heading.depth) throw new SpliceError(`Block is not a heading: ${headingId}`);
  const from = blocks.indexOf(heading);
  let to = blocks.length;
  for (let i = from + 1; i < blocks.length; i++) {
    const next = blocks[i];
    if (next.type === "heading" && (next.depth ?? 7) <= heading.depth) {
      to = i;
      break;
    }
  }
  const covered = blocks.slice(from, to);
  return { start: heading.start, end: covered[covered.length - 1].end, blocks: covered };
}

/** Occurrences of `find` in `text`, overlapping ones included so an ambiguous match is never missed. */
function countMatches(text: string, find: string): number {
  let count = 0;
  for (let at = text.indexOf(find); at >= 0; at = text.indexOf(find, at + 1)) count++;
  return count;
}

/** Turns one operation into a byte range edit against the base source. */
function toEdit(source: string, blocks: SourceBlock[], op: Operation): Edit {
  const block = blockById(blocks, op.blockId);
  if (op.kind === "insertAfter") {
    if (!op.newText?.trim()) throw new SpliceError(`insertAfter needs newText: ${op.blockId}`);
    return { start: block.end, end: block.end, text: `\n\n${op.newText.trim()}` };
  }
  if (op.kind === "delete") {
    // Take the blank line after the block with it, or the one before when it is the last block.
    const after = source.slice(block.end).match(/^\s*\n\n/);
    if (after) return { start: block.start, end: block.end + after[0].length, text: "" };
    const before = source.slice(0, block.start).match(/\n\n\s*$/);
    return { start: block.start - (before ? before[0].length : 0), end: block.end, text: "" };
  }
  if (op.kind !== "replace") throw new SpliceError(`Unknown operation kind: ${String(op.kind)}`);
  if (typeof op.newText !== "string" || op.newText === "") throw new SpliceError(`replace needs newText: ${op.blockId}`);
  if (op.span === "section") {
    if (op.find) throw new SpliceError("A section replace cannot use find.");
    const { start, end } = sectionRange(blocks, op.blockId);
    return { start, end, text: op.newText };
  }
  if (!op.find) return { start: block.start, end: block.end, text: op.newText };
  const inside = source.slice(block.start, block.end);
  const matches = countMatches(inside, op.find);
  if (matches !== 1) {
    throw new SpliceError(`"${op.find}" matches ${matches} times in ${op.blockId}, it must match exactly once.`);
  }
  const at = block.start + inside.indexOf(op.find);
  return { start: at, end: at + op.find.length, text: op.newText };
}

/** Edits in document order. Ties keep the operation order, so two inserts at one spot land as listed. */
const inDocumentOrder = (edits: Edit[]) =>
  edits.map((edit, i) => ({ edit, i })).sort((a, b) => a.edit.start - b.edit.start || a.edit.end - b.edit.end || a.i - b.i).map((o) => o.edit);

/** Resolves every operation to a range, in operation order, rejecting overlaps. */
export function resolveEdits(source: string, operations: Operation[]): Edit[] {
  if (operations.length === 0) throw new SpliceError("The proposal has no operations.");
  const blocks = splitSource(source);
  const edits = operations.map((op) => toEdit(source, blocks, op));
  const ordered = inDocumentOrder(edits);
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].start < ordered[i - 1].end) throw new SpliceError("Two operations change the same text.");
  }
  return edits;
}

/** Applies resolved edits back to front, so earlier offsets stay valid. Every byte outside the ranges is kept. */
export function applyEdits(source: string, edits: Edit[]): string {
  let out = source;
  for (const edit of inDocumentOrder(edits).reverse()) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  return out;
}

/** True when the text between and around the edited ranges is identical in `next`. The guard before any write. */
export function outsideRangesUnchanged(source: string, next: string, edits: Edit[]): boolean {
  let from = 0;
  let cursor = 0;
  for (const edit of inDocumentOrder(edits)) {
    const gap = source.slice(from, edit.start);
    if (!next.startsWith(gap, cursor)) return false;
    cursor += gap.length + edit.text.length;
    from = edit.end;
  }
  return next.slice(cursor) === source.slice(from);
}

export function splice(source: string, operations: Operation[]): string {
  return applyEdits(source, resolveEdits(source, operations));
}

const headingLines = (text: string) => [...text.matchAll(/^(#{1,2})\s+(.+?)\s*#*\s*$/gm)].map((m) => `${m[1]} ${m[2]}`);
const tableHeaders = (text: string) => [...text.matchAll(/^(\|.+\|)\s*\n\|[\s:|-]+\|\s*$/gm)].map((m) => m[1].replace(/\s+/g, " ").trim());

/** True when a fence line opens without a matching close, which would swallow the text after it. */
export const hasOpenFence = (text: string) => (text.match(/^\s*(```|~~~)/gm)?.length ?? 0) % 2 !== 0;

/** Problems that make a section rewrite break the template: fences left open, headings or table columns changed. */
export function structureProblems(oldText: string, newText: string): string[] {
  const problems: string[] = [];
  if (hasOpenFence(newText)) problems.push("A code fence is left open.");
  const before = headingLines(oldText);
  const after = headingLines(newText);
  if (before.join("\n") !== after.join("\n")) problems.push(`Headings of level 1 or 2 changed. Expected: ${before.join(" | ") || "none"}.`);
  const columns = tableHeaders(newText);
  for (const header of tableHeaders(oldText)) {
    if (!columns.includes(header)) problems.push(`A table lost or changed its columns: ${header}`);
  }
  return problems;
}
