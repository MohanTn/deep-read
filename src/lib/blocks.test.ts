import { blockKeys, insertAfterBlock, noteMarkdown, replaceBlocks, splitBlocks, stripWrappingFence } from "./blocks";

describe("blockKeys", () => {
  it("keeps a block's key when text is added above it, and tells duplicates apart", () => {
    const before = blockKeys(splitBlocks("Same.\n\nSame.\n\nLast.\n"));
    const after = blockKeys(splitBlocks("## New\n\nSame.\n\nSame.\n\nLast.\n"));
    expect(after.slice(1)).toEqual(before);
    expect(new Set(before).size).toBe(3);
  });
});

const md = `# Title

First paragraph.

- a
- b

\`\`\`mermaid
graph TD; A-->B
\`\`\`

Last paragraph.
`;

describe("blocks", () => {
  it("splits top-level blocks and keeps fences intact", () => {
    const blocks = splitBlocks(md);
    expect(blocks.map((b) => b.token.type)).toEqual(["heading", "paragraph", "list", "code", "paragraph"]);
    expect(blocks[3].raw).toContain("graph TD");
    expect(blocks.map((b) => b.index)).toEqual([0, 1, 2, 3, 4]);
  });

  it("replaces a range of blocks with new markdown", () => {
    const next = replaceBlocks(md, 1, 2, "Merged paragraph.");
    expect(splitBlocks(next).map((b) => b.raw)).toEqual([
      "# Title",
      "Merged paragraph.",
      expect.stringContaining("mermaid"),
      "Last paragraph.",
    ]);
  });

  it("inserts a block after a given index", () => {
    const next = insertAfterBlock(md, 0, "> note");
    expect(splitBlocks(next)[1].raw).toBe("> note");
  });

  it("unwraps a whole-answer markdown fence but leaves inner fences", () => {
    expect(stripWrappingFence("```markdown\nHello **x**\n```")).toBe("Hello **x**");
    const inner = "Text\n\n```js\ncode\n```";
    expect(stripWrappingFence(inner)).toBe(inner);
  });

  it("formats follow-ups as a blockquote note", () => {
    const note = noteMarkdown([{ question: "Why?", answer: "Because.\n\nMore." }]);
    expect(note).toBe("> **Q: Why?**\n>\n> Because.\n>\n> More.");
  });
});
