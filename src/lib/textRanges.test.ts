import { findTextRanges, normalizeText } from "./textRanges";

function html(markup: string) {
  const root = document.createElement("div");
  root.innerHTML = markup;
  return root;
}

describe("findTextRanges", () => {
  it("finds text that spans inline elements and odd whitespace", () => {
    const root = html("<p>TCP uses a <strong>sliding</strong>\n   window <a>[1]</a>.</p>");
    const [range] = findTextRanges(root, "uses a sliding window");
    expect(range.toString()).toBe("uses a sliding\n   window");
  });

  it("matches curly quotes against straight ones and finds every occurrence", () => {
    const root = html("<p>It’s fast. Later: It's fast.</p>");
    expect(findTextRanges(root, "It's fast")).toHaveLength(2);
  });

  it("finds text that spans document blocks, without their fold arrows", () => {
    const root = html("<div data-block-index='0'><p>One.</p></div><div data-block-index='1'><button>▾</button><h2>Two</h2></div>");
    const [range] = findTextRanges(root, "One.\n\nTwo");
    expect(range.startContainer.textContent).toBe("One.");
    expect(range.endContainer.textContent).toBe("Two");
  });

  it("returns nothing for missing or empty text", () => {
    const root = html("<p>Hello</p>");
    expect(findTextRanges(root, "Goodbye")).toEqual([]);
    expect(findTextRanges(root, "   ")).toEqual([]);
  });

  it("normalizes like the page reader does", () => {
    expect(normalizeText("  “Quoted”  —  text \n here ")).toBe('"Quoted" - text here');
  });
});
