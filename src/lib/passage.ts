import { splitBlocks, type Block } from "./blocks";

/** First and last block index, both included. */
export type Place = { start: number; end: number };

/**
 * Find a passage again after the document changed: the run of blocks equal to the passage's own blocks,
 * the one nearest to `start` when there are several. Null when the passage itself was edited or removed.
 */
export function locatePassage(blocks: Block[], passage: string, start: number): Place | null {
  const wanted = splitBlocks(passage).map((b) => b.raw);
  if (wanted.length === 0) return null;
  const starts = blocks.map((b) => b.index).filter((at) => wanted.every((raw, i) => blocks[at + i]?.raw === raw));
  if (starts.length === 0) return null;
  const nearest = starts.reduce((best, at) => (Math.abs(at - start) < Math.abs(best - start) ? at : best));
  return { start: nearest, end: nearest + wanted.length - 1 };
}
