// @vitest-environment node
import { bumpFor, changedShare, isVersioned, nextVersion, parseVersion, readVersions, recordVersion, tableCell, versionsRange } from "./versions.ts";

const doc = (version: string, body = "Body paragraph.") =>
  `# T: Technical PRD\n\n| Field | Value |\n|---|---|\n| Document type | Technical PRD |\n| Version | ${version} |\n\n> **Summary.** S.\n\n## 1. One\n\n${body}\n`;

const at = new Date("2026-12-22T10:00:00Z");
const meta = { summary: "Clarified one", scope: "1. One", at, updatedAt: "2026-12-01T00:00:00Z" };

/** 100 lines of 10 characters each, so n changed lines are exactly n percent. */
const lines = Array.from({ length: 100 }, (_, i) => `line ${String(i).padStart(3, "0")}.\n`);
const rewrite = (n: number) => lines.map((l, i) => (i < n ? l.replace("line", "LINE") : l)).join("");

describe("diff ratio and bump rule", () => {
  it("measures changed lines against the length before the edit", () => {
    expect(changedShare(lines.join(""), lines.join(""))).toBe(0);
    expect(changedShare(lines.join(""), rewrite(4))).toBeCloseTo(0.04);
    // Two separate runs are summed, the untouched lines between them are not counted.
    const two = lines.map((l, i) => (i === 3 || i === 60 ? l.replace("line", "LINE") : l)).join("");
    expect(changedShare(lines.join(""), two)).toBeCloseTo(0.02);
    expect(changedShare("a\n", "a\nbbbbbbbbbbbb\n")).toBe(1);
  });

  it("is minor under 20% and major from exactly 20%", () => {
    expect(bumpFor(changedShare(lines.join(""), rewrite(19)))).toBe("minor");
    expect(bumpFor(changedShare(lines.join(""), rewrite(20)))).toBe("major");
    expect(nextVersion([1, 3], "minor")).toEqual([1, 4]);
    expect(nextVersion([1, 3], "major")).toEqual([2, 0]);
  });

  it("reads only major.minor", () => {
    expect(parseVersion(" 1.12 ")).toEqual([1, 12]);
    for (const bad of ["{{0.1}}", "1", "1.2.3", "v1.0", ""]) expect(parseVersion(bad)).toBeNull();
  });

  it("strips what would break a table cell and caps the length", () => {
    expect(tableCell("a | b\n```c`")).toBe("a b c");
    expect(tableCell("x".repeat(200))).toHaveLength(120);
  });
});

describe("recordVersion", () => {
  it("creates the section after the summary with a baseline row, then the edit row, and syncs the header", () => {
    const before = doc("0.1", "Body paragraph.\n\n" + "Padding text. ".repeat(40));
    const result = recordVersion(before, before.replace("Body paragraph.", "Body paragraph, clearer."), meta);
    expect(result).toMatchObject({ version: "0.2", previousVersion: "0.1", bump: "minor", backfilled: true });
    expect(result.markdown).toContain("| Version | 0.2 |");
    expect(result.markdown).toContain(
      "> **Summary.** S.\n\n## Versions\n\n| Version | Date | Change | Scope | Bump |\n|---|---|---|---|---|\n" +
        "| 0.1 | 2026-12-01 | Baseline before the first tracked edit | whole document | - |\n" +
        "| 0.2 | 2026-12-22 | Clarified one | 1. One | minor (",
    );
  });

  it("appends one row to an existing section and leaves every other line alone", () => {
    const filler = "Padding text. ".repeat(60);
    const first = recordVersion(doc("1.2", `A.\n\n${filler}`), doc("1.2", `B.\n\n${filler}`), meta).markdown;
    const second = recordVersion(first, first.replace("B.", "C."), meta);
    expect(second).toMatchObject({ version: "1.4", previousVersion: "1.3", backfilled: false });
    const rows = readVersions(second.markdown).versions;
    expect(rows.map((r) => r.version)).toEqual(["1.2", "1.3", "1.4"]);
    const added = second.markdown.split("\n").filter((l) => !first.split("\n").includes(l));
    expect(added.map((l) => l.slice(0, 9))).toEqual(["| Version", "| 1.4 | 2", "C."]);
  });

  it("bumps the major number for a large edit", () => {
    const result = recordVersion(doc("1.3"), doc("1.3", "Something else entirely. ".repeat(20)), meta);
    expect(result).toMatchObject({ version: "2.0", bump: "major" });
    expect(readVersions(result.markdown)).toMatchObject({ currentVersion: "2.0", headerInSync: true });
  });

  it("treats an unreadable header value as 0.0 and notes it", () => {
    const before = doc("{{0.1}}", "Padding text. ".repeat(60) + "\n\nLast line.");
    const result = recordVersion(before, before.replace("Last line.", "Final line."), meta);
    expect(result).toMatchObject({ previousVersion: "0.0", version: "0.1", unreadHeader: "{{0.1}}" });
    expect(result.markdown).toContain("Baseline before the first tracked edit (header was {{0.1}})");
  });

  it("adds a Version row to a header table that has none", () => {
    const before = "# T\n\n| Field | Value |\n|---|---|\n| Document type | Explainer |\n\n## 1. One\n\nBody.\n";
    const result = recordVersion(before, before.replace("Body.", "Text."), meta);
    expect(result.markdown).toContain("| Document type | Explainer |\n| Version | ");
  });

  it("refuses a Versions section that holds something else", () => {
    const before = `${doc("0.1")}\n## Versions\n\n| Release | Node |\n|---|---|\n| 1 | 20 |\n`;
    expect(() => recordVersion(before, before.replace("Body", "Text"), meta)).toThrow(/other columns/);
    expect(versionsRange(before)).toBeNull();
  });

  it("versions templated documents only", () => {
    expect(isVersioned("# Notes\n\nText.\n", false)).toBe(false);
    expect(isVersioned("# Notes\n\nText.\n", true)).toBe(true);
    expect(isVersioned(doc("0.1"), false)).toBe(true);
  });

  it("stays fast on a 100 KB document", () => {
    const big = Array.from({ length: 2000 }, (_, i) => `Line ${i} ${"word ".repeat(9)}\n`).join("");
    const edited = big.replace("Line 10 ", "Line ten ").replace("Line 1990 ", "Line late ");
    const began = performance.now();
    changedShare(big, edited);
    expect(performance.now() - began).toBeLessThan(500);
  });
});
