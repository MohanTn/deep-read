import { splitBlocks } from "./blocks";
import { locatePassage } from "./passage";

const locate = (markdown: string, passage: string, start: number) => locatePassage(splitBlocks(markdown), passage, start);

describe("locatePassage", () => {
  it("finds a passage of several blocks after text was added above it", () => {
    expect(locate("# T\n\nNew.\n\nOne.\n\n- a\n- b\n\nLast.\n", "One.\n\n- a\n- b", 1)).toEqual({ start: 2, end: 3 });
  });

  it("picks the occurrence nearest to the hint", () => {
    const markdown = "Same.\n\nA.\n\nB.\n\nSame.\n\nC.\n";
    expect(locate(markdown, "Same.", 0)).toEqual({ start: 0, end: 0 });
    expect(locate(markdown, "Same.", 2)).toEqual({ start: 3, end: 3 });
  });

  it("finds a rewrite whose blocks are not separated by blank lines", () => {
    expect(locate("# T\n\nIntro:\n- a\n\nLast.\n", "Intro:\n- a\n", 1)).toEqual({ start: 1, end: 2 });
  });

  it("returns null when the passage was edited, cut short or is empty", () => {
    expect(locate("One!\n\nTwo.\n", "One.", 0)).toBeNull();
    expect(locate("One.\n", "One.\n\nTwo.", 0)).toBeNull();
    expect(locate("One.\n", "", 0)).toBeNull();
  });
});
