import { splitBlocks } from "./blocks";
import { ancestorKeys, collapsibleKeys, headingsOf, hiddenBlocks, titleOf } from "./sections";

const md = ["# Title", "intro", "## A", "a1", "### A.1", "a11", "## B", "b1"].join("\n\n");
const heads = headingsOf(splitBlocks(md));

describe("sections", () => {
  it("treats a single top-level heading as the title, not a section", () => {
    const titled = headingsOf(splitBlocks("# Title\n\n## A\n\na\n\n## B\n\nb"));
    expect(titleOf(titled)?.text).toBe("Title");
    expect(titleOf(headingsOf(splitBlocks("## A\n\na\n\n## B\n\nb")))).toBeUndefined();
    expect(collapsibleKeys(titled)).toEqual(["## A", "## B"]);
  });

  it("finds headings and where each section ends", () => {
    expect(heads.map((h) => [h.text, h.depth, h.index, h.end])).toEqual([
      ["Title", 1, 0, 7],
      ["A", 2, 2, 5],
      ["A.1", 3, 4, 5],
      ["B", 2, 6, 7],
    ]);
  });

  it("hides the content of collapsed sections, including nested ones", () => {
    expect([...hiddenBlocks(heads, new Set(["## A"]))]).toEqual([3, 4, 5]);
    expect([...hiddenBlocks(heads, new Set(["### A.1"]))]).toEqual([5]);
    expect(hiddenBlocks(heads, new Set()).size).toBe(0);
  });

  it("collapses everything below a single title and reveals ancestors", () => {
    expect(collapsibleKeys(heads)).toEqual(["## A", "### A.1", "## B"]);
    expect(ancestorKeys(heads, 5)).toEqual(["# Title", "## A", "### A.1"]);
  });
});
