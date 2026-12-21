// @vitest-environment node
import { applyEdits, hashOf, outsideRangesUnchanged, resolveEdits, sectionRange, splice, splitSource, structureProblems } from "./splice.ts";

const doc = `# Title

Intro paragraph.

## 1. One

First para with user name.

- a
- b

| Col A | Col B |
|---|---|
| 1 | 2 |

### 1.1 Sub

Sub para.

## 2. Two

Second user para.

\`\`\`mermaid
graph TD; A-->B
\`\`\`
`;

describe("splitSource", () => {
  it("gives blocks whose ranges rebuild the source with the gaps untouched", () => {
    const blocks = splitSource(doc);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "heading", "paragraph", "list", "table", "heading", "paragraph", "heading", "paragraph", "code"]);
    expect(blocks.every((b) => b.end > b.start)).toBe(true);
    expect(doc.slice(blocks[3].start, blocks[3].end)).toBe("First para with user name.");
    expect(doc.slice(blocks[10].start, blocks[10].end)).toMatch(/^```mermaid[\s\S]*```$/);
    // Replacing every block by itself must round trip byte for byte.
    expect(applyEdits(doc, blocks.map((b) => ({ start: b.start, end: b.end, text: doc.slice(b.start, b.end) })))).toBe(doc);
  });

  it("refuses a source the parser would rewrite, such as CRLF", () => {
    expect(() => splitSource("# T\r\n\r\ntext\r\n")).toThrow(/cannot be split/);
  });
});

describe("sectionRange", () => {
  it("runs to the next heading of the same or higher level, subsections included", () => {
    const blocks = splitSource(doc);
    const one = sectionRange(blocks, "b2");
    expect(doc.slice(one.start, one.end).startsWith("## 1. One")).toBe(true);
    expect(doc.slice(one.start, one.end).endsWith("Sub para.")).toBe(true);
    const two = sectionRange(blocks, "b8");
    expect(doc.slice(two.start, two.end).endsWith("```")).toBe(true);
    expect(() => sectionRange(blocks, "b1")).toThrow(/not a heading/);
  });
});

describe("splice", () => {
  it("changes only the target block", () => {
    const next = splice(doc, [{ blockId: "b1", kind: "replace", newText: "Better intro." }]);
    expect(next).toBe(doc.replace("Intro paragraph.", "Better intro."));
  });

  it("replaces a section and leaves its neighbours byte for byte", () => {
    const next = splice(doc, [{ blockId: "b2", kind: "replace", span: "section", newText: "## 1. One\n\nRewritten." }]);
    const before = doc.slice(0, doc.indexOf("## 1. One"));
    const after = doc.slice(doc.indexOf("## 2. Two"));
    expect(next).toBe(`${before}## 1. One\n\nRewritten.\n\n${after}`);
  });

  it("applies find and replace pairs only when each matches exactly once in its block", () => {
    const ops = [
      { blockId: "b3", kind: "replace" as const, find: "user", newText: "member" },
      { blockId: "b9", kind: "replace" as const, find: "user", newText: "member" },
    ];
    expect(splice(doc, ops)).toBe(doc.replace("with user name", "with member name").replace("Second user para", "Second member para"));
    expect(() => splice(doc, [{ blockId: "b3", kind: "replace", find: "a", newText: "x" }])).toThrow(/matches 3 times/);
    expect(() => splice(doc, [{ blockId: "b3", kind: "replace", find: "zzz", newText: "x" }])).toThrow(/matches 0 times/);
  });

  it("inserts after and deletes blocks without disturbing the blank lines around them", () => {
    expect(splice(doc, [{ blockId: "b1", kind: "insertAfter", newText: "> note" }])).toBe(doc.replace("Intro paragraph.\n", "Intro paragraph.\n\n> note\n"));
    expect(splice(doc, [{ blockId: "b1", kind: "delete" }])).toBe(doc.replace("Intro paragraph.\n\n", ""));
    expect(splice("A\n\nB\n", [{ blockId: "b1", kind: "delete" }])).toBe("A\n");
  });

  it("rejects overlapping operations and empty proposals", () => {
    expect(() =>
      splice(doc, [
        { blockId: "b1", kind: "replace", newText: "x" },
        { blockId: "b1", kind: "delete" },
      ]),
    ).toThrow(/same text/);
    expect(() => splice(doc, [])).toThrow(/no operations/);
    expect(() => splice(doc, [{ blockId: "b99", kind: "delete" }])).toThrow(/does not exist/);
  });

  it("keeps two inserts at one spot in the order listed", () => {
    const next = splice("A\n", [
      { blockId: "b0", kind: "insertAfter", newText: "one" },
      { blockId: "b0", kind: "insertAfter", newText: "two" },
    ]);
    expect(next).toBe("A\n\none\n\ntwo\n");
  });

  it("confirms that nothing outside the ranges moved", () => {
    const edits = resolveEdits(doc, [{ blockId: "b1", kind: "replace", newText: "Z" }]);
    expect(outsideRangesUnchanged(doc, applyEdits(doc, edits), edits)).toBe(true);
    expect(outsideRangesUnchanged(doc, `${applyEdits(doc, edits)}!`, edits)).toBe(false);
  });
});

describe("hashOf and structureProblems", () => {
  it("hashes content deterministically", () => {
    expect(hashOf("a")).toBe(hashOf("a"));
    expect(hashOf("a")).not.toBe(hashOf("b"));
  });

  it("flags renamed headings, changed table columns and open fences", () => {
    const old = "## 1. One\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n### Sub\n";
    expect(structureProblems(old, "## 1. One\n\nText.\n\n| A | B |\n|---|---|\n| 9 | 9 |\n\n### Other sub\n")).toEqual([]);
    expect(structureProblems(old, "## 1. Uno\n\n| A | B |\n|---|---|\n")[0]).toMatch(/Headings of level 1 or 2 changed/);
    expect(structureProblems(old, "## 1. One\n\n| A | C |\n|---|---|\n").join()).toMatch(/lost or changed its columns/);
    expect(structureProblems(old, "## 1. One\n\n| A | B |\n|---|---|\n\n```js\nx\n")).toContain("A code fence is left open.");
  });
});
