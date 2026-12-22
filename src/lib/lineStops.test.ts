import { buildFocusLine } from "./lineFocus";
import { anchorOf, findStop, firstVisibleAnchor, groupRows, measureStops, type LineStop } from "./lineStops";

const rect = (top: number, bottom = top + 20) => ({ top, bottom, left: 0, right: 50, width: 50, height: bottom - top, x: 0, y: top });

/** Fake layout: each word of the page sits on the row listed for it. jsdom does no layout of its own. */
function stubRows(rows: Record<string, number>) {
  Range.prototype.getClientRects = function (this: Range) {
    const top = rows[this.toString()];
    return (top === undefined ? [] : [rect(top)]) as unknown as DOMRectList;
  };
}

const stop = (blockIndex: number, kind: LineStop["kind"], at: number): LineStop => ({
  index: 0,
  blockIndex,
  kind,
  top: 0,
  height: 20,
  unit: "u",
  item: at,
  ...(kind === "text" ? { startOffset: at, endOffset: at + 1 } : { itemIndex: at }),
});

afterEach(() => {
  delete (Range.prototype as Partial<Range>).getClientRects;
  document.body.innerHTML = "";
});

describe("groupRows", () => {
  it("starts a new row when the next word is lower and keeps the offsets of each row", () => {
    const rows = groupRows([
      { top: 0, bottom: 20, start: 0, end: 3 },
      { top: 0, bottom: 20, start: 4, end: 7 },
      { top: 24, bottom: 44, start: 8, end: 13 },
    ]);
    expect(rows).toEqual([
      { top: 0, bottom: 20, start: 0, end: 7 },
      { top: 24, bottom: 44, start: 8, end: 13 },
    ]);
  });

  it("keeps a taller inline box on the row it overlaps", () => {
    const rows = groupRows([
      { top: 0, bottom: 20, start: 0, end: 3 },
      { top: -2, bottom: 24, start: 4, end: 9 },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ top: -2, bottom: 24, start: 0, end: 9 });
  });
});

describe("findStop", () => {
  const stops = [stop(0, "text", 0), stop(0, "text", 40), stop(2, "text", 0), stop(2, "text", 30), stop(5, "tableRow", 1)];

  it("returns the row holding the offset, even when it starts mid row after a rewrap", () => {
    expect(findStop(stops, { blockIndex: 2, kind: "text", position: 35 })).toBe(3);
    expect(findStop(stops, { blockIndex: 2, kind: "text", position: 29 })).toBe(2);
  });

  it("falls back to the nearest block when the content is gone", () => {
    expect(findStop(stops, { blockIndex: 1, kind: "text", position: 0 })).toBe(2);
    expect(findStop(stops, { blockIndex: 4, kind: "text", position: 0 })).toBe(4);
    expect(findStop(stops, { blockIndex: 9, kind: "text", position: 0 })).toBe(4);
  });

  it("handles no anchor and no stops", () => {
    expect(findStop(stops, null)).toBe(0);
    expect(findStop([], { blockIndex: 0, kind: "text", position: 0 })).toBe(0);
  });
});

describe("measureStops", () => {
  function page(html: string) {
    const viewport = document.createElement("div");
    viewport.innerHTML = `<article>${html}</article>`;
    document.body.append(viewport);
    return { viewport, container: viewport.firstElementChild as HTMLElement };
  }

  it("makes one stop per sentence, even when it wraps over rows, and finds it again by offset", () => {
    stubRows({ One: 0, two: 0, "three.": 24, Four: 24, five: 48, "six.": 48 });
    const { viewport, container } = page('<div data-block-index="0"><p>One two three. Four five six.</p></div>');
    const stops = measureStops(container, viewport);
    expect(stops.map((s) => [s.startOffset, s.endOffset, s.top, s.height])).toEqual([
      [0, 14, 0, 44],
      [15, 29, 24, 44],
    ]);
    const line = buildFocusLine(container.firstElementChild as HTMLElement, stops[1]);
    expect(line?.tagName).toBe("P");
    expect(line?.textContent).toBe("Four five six.");
    expect(findStop(stops, { blockIndex: 0, kind: "text", position: 20 })).toBe(1);
    expect(firstVisibleAnchor(container, viewport)).toEqual(anchorOf(stops[0]));
  });

  it("does not split at abbreviations and keeps list items and headings apart", () => {
    stubRows({ Use: 0, "e.g.": 0, tools: 0, "now.": 0, One: 30, Two: 60 });
    const { viewport, container } = page('<div data-block-index="0"><p>Use e.g. tools now.</p></div><div data-block-index="1"><ul><li>One</li><li>Two</li></ul></div>');
    expect(measureStops(container, viewport).map((s) => [s.blockIndex, s.startOffset, s.endOffset])).toEqual([
      [0, 0, 19],
      [1, 0, 3],
      [1, 3, 6],
    ]);
  });

  it("splits a very long sentence at row ends", () => {
    const words = Array.from({ length: 8 }, (_, i) => `w${i}`);
    stubRows(Object.fromEntries(words.map((w, i) => [w, i * 24])));
    const { viewport, container } = page(`<div data-block-index="0"><p>${words.join(" ")}</p></div>`);
    expect(measureStops(container, viewport).map((s) => s.startOffset)).toEqual([0, 18]);
  });

  it("gives table rows, code lines and media their own stops, with the table header on the row", () => {
    stubRows({ "let a": 100, "let b": 120 });
    const { viewport, container } = page(`
      <div data-block-index="0"><table><thead><tr><th>Key</th></tr></thead><tbody><tr><td>Down</td></tr><tr><td>Up</td></tr></tbody></table></div>
      <div data-block-index="1"><pre><code>let a\n\nlet b\n</code></pre></div>
      <div data-block-index="2"><figure role="img"><svg></svg></figure></div>`);
    const rows = container.querySelectorAll("tr");
    rows.forEach((row, i) => (row.getBoundingClientRect = () => rect(i * 30) as DOMRect));
    container.querySelector("figure")!.getBoundingClientRect = () => rect(300, 400) as DOMRect;

    const stops = measureStops(container, viewport);
    expect(stops.map((s) => [s.blockIndex, s.kind, s.itemIndex])).toEqual([
      [0, "tableRow", 1],
      [0, "tableRow", 2],
      [1, "codeLine", 0],
      [1, "codeLine", 2],
      [2, "media", 0],
    ]);
    const table = buildFocusLine(container.querySelector<HTMLElement>('[data-block-index="0"]')!, stops[1])!;
    expect([...table.querySelectorAll("th, td")].map((c) => c.textContent)).toEqual(["Key", "Up"]);
    expect(buildFocusLine(container.querySelector<HTMLElement>('[data-block-index="1"]')!, stops[3])?.textContent).toBe("let b");
    expect(buildFocusLine(container.querySelector<HTMLElement>('[data-block-index="2"]')!, stops[4])?.tagName).toBe("FIGURE");
  });

  it("shows a table that fits the window as one stop, and falls back to rows when it is taller", () => {
    stubRows({});
    const { viewport, container } = page(
      '<div data-block-index="0"><table><thead><tr><th>Key</th></tr></thead><tbody><tr><td>Down</td></tr><tr><td>Up</td></tr></tbody></table></div>',
    );
    const table = container.querySelector("table")!;
    table.getBoundingClientRect = () => rect(10, 110) as DOMRect;
    container.querySelectorAll("tr").forEach((row, i) => (row.getBoundingClientRect = () => rect(i * 30, i * 30 + 20) as DOMRect));

    Object.defineProperty(viewport, "clientHeight", { value: 600, configurable: true });
    const whole = measureStops(container, viewport);
    expect(whole.map((s) => [s.kind, s.top, s.height])).toEqual([["table", 10, 100]]);
    const line = buildFocusLine(container.firstElementChild as HTMLElement, whole[0])!;
    expect([...line.querySelectorAll("th, td")].map((c) => c.textContent)).toEqual(["Key", "Down", "Up"]);

    Object.defineProperty(viewport, "clientHeight", { value: 100, configurable: true });
    expect(measureStops(container, viewport).map((s) => s.kind)).toEqual(["tableRow", "tableRow"]);
  });

  it("skips content with no height", () => {
    stubRows({});
    const { viewport, container } = page('<div data-block-index="0"><p>Hidden</p><hr></div>');
    expect(measureStops(container, viewport)).toEqual([]);
  });
});
