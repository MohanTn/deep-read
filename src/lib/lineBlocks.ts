import type { LineStop } from "./lineStops";

/** Line reading steps by a fitted block: as much of one structural unit as fits the window when enlarged. */

/** Sentences per step, so a dense paragraph cannot swallow the whole window. Lists, tables and code have no cap. */
export const MAX_SENTENCES = 5;

/** Whether these stops, enlarged together, fit the window. */
export type Fits = (stops: LineStop[]) => boolean;

/**
 * Table rows stack, so their heights add up and one measure of the whole table answers every candidate.
 * `heights` starts at row `from`, and `chrome` is everything that is not a body row, such as the header.
 */
export const rowFits =
  (heights: number[], from: number, chrome: number, limit: number): Fits =>
  (stops) =>
    stops.reduce((sum, s) => sum + (heights[(s.itemIndex ?? 0) - from] ?? 0), chrome) <= limit;

/** Consecutive elements sharing a key, in order. */
function groupBy<T>(list: T[], key: (item: T) => string | number): T[][] {
  const groups: T[][] = [];
  list.forEach((item, i) => {
    if (i > 0 && key(list[i - 1]) === key(item)) groups[groups.length - 1].push(item);
    else groups.push([item]);
  });
  return groups;
}

/** The stops of each structural unit, in reading order. A block never crosses one of these boundaries. */
export const unitsOf = (stops: LineStop[]) => groupBy(stops, (s) => `${s.blockIndex}:${s.unit}`);

/** A stop that is too big on its own is read row by row. */
const rowsOf = (stop: LineStop, fits: Fits): LineStop[][] =>
  stop.rows && !fits([stop]) ? stop.rows.map((row) => [{ ...stop, ...row, rows: undefined }]) : [[stop]];

/**
 * The steps of one unit. Whole items are added to a step while it still fits. An item that does not fit by itself
 * is split into its own stops, and only those are ever split further.
 */
export function fitBlocks(unit: LineStop[], fits: Fits): LineStop[][] {
  const cap = unit[0]?.prose ? MAX_SENTENCES : Infinity;
  const items = groupBy(unit, (s) => s.item);
  const steps: LineStop[][] = [];
  for (let from = 0; from < items.length; ) {
    const take = (count: number) => items.slice(from, from + count).flat();
    let count = Math.min(cap, items.length - from);
    // Measuring is the costly part. All of it usually fits, so that is tried first, then a binary search.
    if (!fits(take(count))) {
      let most = count - 1;
      count = 0;
      while (count < most) {
        const middle = Math.ceil((count + most) / 2);
        if (fits(take(middle))) count = middle;
        else most = middle - 1;
      }
    }
    if (count === 0) {
      for (const stop of items[from]) steps.push(...rowsOf(stop, fits));
      from++;
    } else {
      steps.push(take(count));
      from += count;
    }
  }
  return steps;
}
