import { Lexer, type Token } from "marked";

export type Block = { index: number; raw: string; token: Token };

export type Turn = { question: string; answer: string };

/** Split markdown into top-level blocks (headings, paragraphs, lists, code fences, ...). */
export function splitBlocks(markdown: string): Block[] {
  return Lexer.lex(markdown)
    .filter((t) => t.type !== "space" && t.type !== "def")
    .map((token, index) => ({ index, raw: token.raw.trim(), token }));
}

export function joinBlocks(raws: string[]): string {
  return raws.map((r) => r.trim()).filter(Boolean).join("\n\n") + "\n";
}

/** Replace blocks start..end (inclusive) with new markdown. */
export function replaceBlocks(markdown: string, start: number, end: number, replacement: string): string {
  const raws = splitBlocks(markdown).map((b) => b.raw);
  raws.splice(start, end - start + 1, replacement);
  return joinBlocks(raws);
}

export function insertAfterBlock(markdown: string, index: number, insertion: string): string {
  const raws = splitBlocks(markdown).map((b) => b.raw);
  raws.splice(index + 1, 0, insertion);
  return joinBlocks(raws);
}

/** Models sometimes wrap a whole answer in ```markdown fences, unwrap that. */
export function stripWrappingFence(text: string): string {
  const match = text.trim().match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/);
  return (match ? match[1] : text).trim();
}

/** A blockquote note that records the follow-up thread next to the passage. */
export function noteMarkdown(turns: Turn[]): string {
  return turns
    .map((t) => `**Q: ${t.question.trim()}**\n\n${t.answer.trim()}`)
    .join("\n\n")
    .split("\n")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n");
}
