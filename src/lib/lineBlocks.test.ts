import { fitBlocks, rowFits, unitsOf, type Fits } from "./lineBlocks";
import { buildFocusLine } from "./lineFocus";
import type { LineStop } from "./lineStops";

const stop = (item: number, extra: Partial<LineStop> = {}): LineStop => ({
  index: item,
  kind: "text",
  blockIndex: 0,
  startOffset: item * 10,
  endOffset: item * 10 + 9,
  top: item * 20,
  height: 20,
  unit: "text0",
  item,
  prose: true,
  ...extra,
});

const sentences = (n: number, extra: Partial<LineStop> = {}) => Array.from({ length: n }, (_, i) => stop(i, extra));
const sizes = (steps: LineStop[][]) => steps.map((s) => s.length);
/** A window that holds this many stops. */
const room = (n: number): Fits => (stops) => stops.length <= n;

describe("fitBlocks", () => {
  it("takes a whole paragraph of up to five sentences as one step", () => {
    expect(sizes(fitBlocks(sentences(3), room(10)))).toEqual([3]);
    expect(sizes(fitBlocks(sentences(7), room(10)))).toEqual([5, 2]);
  });

  it("splits at the last sentence that fits and keeps the rest for the next step", () => {
    expect(sizes(fitBlocks(sentences(5), room(2)))).toEqual([2, 2, 1]);
  });

  it("does not cap a list, and splits it only between items", () => {
    const list = sentences(8, { prose: undefined, list: true, unit: "list0" });
    expect(sizes(fitBlocks(list, room(10)))).toEqual([8]);
    // Three items of two sentences each, room for three sentences: no item is cut.
    const pairs = list.slice(0, 6).map((s, i) => ({ ...s, item: Math.floor(i / 2) }));
    expect(sizes(fitBlocks(pairs, room(3)))).toEqual([2, 2, 2]);
  });

  it("falls back to single rows when one sentence is too big", () => {
    const rows = [0, 1].map((i) => ({ startOffset: i, endOffset: i + 1, top: i * 20, height: 20 }));
    const steps = fitBlocks([stop(0, { rows })], () => false);
    expect(steps.map((s) => [s[0].startOffset, s[0].top])).toEqual([[0, 0], [1, 20]]);
  });

  it("fits table rows by adding up their heights under the header", () => {
    const rows = [1, 2, 3, 4].map((i) => stop(i, { kind: "tableRow", itemIndex: i, unit: "table", prose: undefined }));
    // Header 10, limit 100: rows of 40 and 40 fit together, the row of 75 only alone.
    expect(sizes(fitBlocks(rows, rowFits([40, 40, 75, 20], 1, 10, 100)))).toEqual([2, 1, 1]);
  });

  it("holds the columns of a table step at the measured widths", () => {
    const block = document.createElement("div");
    block.innerHTML = "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>";
    const table = buildFocusLine(block, stop(1, { kind: "tableRow", itemIndex: 1, columns: [30, 70] }));
    expect([...(table?.querySelectorAll("col") ?? [])].map((col) => col.style.width)).toEqual(["30px", "70px"]);
    expect([table?.style.width, table?.style.tableLayout]).toEqual(["100px", "fixed"]);
  });

  it("never crosses a structural boundary", () => {
    const units = unitsOf([stop(0), stop(1), stop(0, { unit: "list0" }), stop(0, { blockIndex: 1 })]);
    expect(units.map((u) => u.length)).toEqual([2, 1, 1]);
  });
});
