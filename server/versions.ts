import { sectionRange, splitSource, type SourceBlock } from "./splice.ts";

/**
 * Per document version history, kept in the document itself: a `## Versions` table that gets one row per applied
 * surgical edit, and the `Version` row of the header table, which always equals the newest one.
 */

export type Bump = "major" | "minor";
/** An edit that changes this share of the document or more bumps the major number. */
export const MAJOR_SHARE = 0.2;

export type VersionEntry = {
  version: string;
  createdAt: string;
  summary: string;
  scope: string;
  bump: string;
  changedShare?: number;
};

export type Recorded = {
  markdown: string;
  version: string;
  previousVersion: string;
  bump: Bump;
  changedShare: number;
  backfilled: boolean;
  /** The header value as found, when it could not be read as major.minor. */
  unreadHeader?: string;
};

type Version = [major: number, minor: number];
type Range = { start: number; end: number };

const COLUMNS = ["Version", "Date", "Change", "Scope", "Bump"];
const TABLE_HEAD = `| ${COLUMNS.join(" | ")} |\n|${"---|".repeat(COLUMNS.length)}`;
const SUMMARY_MAX = 120;
/** Above this many line pairs a run of changes is counted whole instead of compared line by line. */
const MAX_CELLS = 4_000_000;

export function parseVersion(text: string): Version | null {
  const match = text.trim().match(/^(\d+)\.(\d+)$/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

const format = ([major, minor]: Version) => `${major}.${minor}`;
const newer = (a: Version, b: Version) => (a[0] - b[0] || a[1] - b[1]) > 0;

export const bumpFor = (share: number): Bump => (share >= MAJOR_SHARE ? "major" : "minor");

export const nextVersion = ([major, minor]: Version, bump: Bump): Version => (bump === "major" ? [major + 1, 0] : [major, minor + 1]);

/** Characters changed between two texts, by lines: for each run of differing lines, the longer of the two sides. */
export function changedChars(before: string, after: string): number {
  const a = before.split(/(?<=\n)/);
  const b = after.split(/(?<=\n)/);
  let from = 0;
  while (from < a.length && from < b.length && a[from] === b[from]) from++;
  let endA = a.length;
  let endB = b.length;
  while (endA > from && endB > from && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const x = a.slice(from, endA);
  const y = b.slice(from, endB);
  const size = (lines: string[]) => lines.reduce((n, line) => n + line.length, 0);
  if (!x.length || !y.length || x.length * y.length > MAX_CELLS) return Math.max(size(x), size(y));

  // Lines become numbers first, so filling the table compares integers, not strings.
  const ids = new Map<string, number>();
  const idOf = (line: string) => ids.get(line) ?? ids.set(line, ids.size).size - 1;
  const p = Int32Array.from(x, idOf);
  const q = Int32Array.from(y, idOf);

  // Longest common subsequence of lines, filled from the end so it can be walked from the start.
  const width = y.length + 1;
  const common = new Uint32Array((x.length + 1) * width);
  for (let i = p.length - 1; i >= 0; i--) {
    for (let j = q.length - 1; j >= 0; j--) {
      const at = i * width + j;
      common[at] = p[i] === q[j] ? common[at + width + 1] + 1 : Math.max(common[at + width], common[at + 1]);
    }
  }
  let changed = 0;
  let removed = 0;
  let added = 0;
  const flush = () => {
    changed += Math.max(removed, added);
    removed = added = 0;
  };
  for (let i = 0, j = 0; i < x.length || j < y.length; ) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      flush();
      i++;
      j++;
    } else if (j >= y.length || (i < x.length && common[(i + 1) * width + j] >= common[i * width + j + 1])) {
      removed += x[i++].length;
    } else {
      added += y[j++].length;
    }
  }
  flush();
  return changed;
}

/** Changed characters over the length before the edit, 0 to 1. */
export function changedShare(before: string, after: string): number {
  if (before === after) return 0;
  return before.length ? Math.min(1, changedChars(before, after) / before.length) : 1;
}

/** Makes model written text safe for one table cell: no pipes, newlines or backticks, and capped. */
export const tableCell = (text: string, max = SUMMARY_MAX) =>
  text.replace(/[|`\s]+/g, " ").trim().slice(0, max).trim();

const cellsOf = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

const HEADER_TABLE = /^\|\s*Field\s*\|\s*Value\s*\|/i;
const VERSION_ROW = /^(\|\s*Version\s*\|)(.*)\|[ \t]*$/im;
const VERSIONS_HEADING = /^##[ \t]+Versions[ \t]*#*$/;

/** The parts of a document versioning reads and writes. */
function layout(source: string) {
  const blocks = splitSource(source);
  const text = (b: SourceBlock) => source.slice(b.start, b.end);
  const firstSection = blocks.find((b) => b.type === "heading" && b.depth === 2);
  const intro = firstSection ? blocks.slice(0, blocks.indexOf(firstSection)) : blocks;
  const header = intro.find((b) => b.type === "table" && HEADER_TABLE.test(text(b)));
  const heading = blocks.find((b) => b.type === "heading" && b.depth === 2 && VERSIONS_HEADING.test(text(b)));
  const section = heading ? sectionRange(blocks, heading.id) : undefined;
  const table = section?.blocks.find((b) => b.type === "table");
  const rows = table ? text(table).split("\n").slice(2).map(cellsOf) : [];
  const foreign = !!table && cellsOf(text(table).split("\n")[0]).join("|").toLowerCase() !== COLUMNS.join("|").toLowerCase();
  return { text, firstSection, header, heading, section, table, rows, foreign };
}

/** Bytes of the managed Versions section, which ordinary edits may not touch. */
export function versionsRange(source: string): Range | null {
  const { section, foreign } = layout(source);
  return section && !foreign ? { start: section.start, end: section.end } : null;
}

/** Templated documents are versioned, ad hoc markdown files are left alone. */
export function isVersioned(source: string, templated: boolean): boolean {
  if (templated) return true;
  const { header, text, section, foreign } = layout(source);
  return (!!section && !foreign) || (!!header && /^\|\s*(Version|Document type)\s*\|/im.test(text(header)));
}

/** Reads the header value and the history. The current version is 0.0 when the header cannot be read. */
export function readVersions(source: string): { currentVersion: string; headerInSync: boolean; versions: VersionEntry[] } {
  const { header, text, rows, foreign } = layout(source);
  const headerValue = header ? text(header).match(VERSION_ROW)?.[2].trim() : undefined;
  const versions = (foreign ? [] : rows).map(([version = "", createdAt = "", summary = "", scope = "", bump = ""]) => {
    const share = bump.match(/\((<?)(\d+)%\)/);
    return { version, createdAt, summary, scope, bump: bump.split(" ")[0], changedShare: share ? (share[1] ? 0 : Number(share[2]) / 100) : undefined };
  });
  const parsed = headerValue === undefined ? null : parseVersion(headerValue);
  const newest = versions.length ? versions[versions.length - 1].version : undefined;
  return {
    currentVersion: parsed ? format(parsed) : "0.0",
    headerInSync: !header || !newest || headerValue === newest,
    versions,
  };
}

/** Rounded down, so a 19.9% edit never reads as 20% next to "minor". */
const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : `${Math.floor(share * 100 + 1e-9)}%`);

const insertAt = (source: string, at: number, text: string) => source.slice(0, at) + text + source.slice(at);

/**
 * Adds this edit's row to `after`, the document with the edit already spliced in, and syncs the header `Version`.
 * A document without a Versions section gets one first, holding a baseline row for the state before the edit.
 */
export function recordVersion(
  before: string,
  after: string,
  edit: { summary: string; scope: string; at: Date; updatedAt: string },
): Recorded {
  const parts = layout(after);
  if (parts.foreign) throw new Error("The Versions section has a table with other columns.");
  const headerText = parts.header ? parts.text(parts.header) : "";
  const headerValue = headerText.match(VERSION_ROW)?.[2].trim();
  const fromHeader = headerValue === undefined ? null : parseVersion(headerValue);
  const last = parts.rows.length ? parseVersion(parts.rows[parts.rows.length - 1][0] ?? "") : null;
  // The higher of the two, so version numbers only ever go up.
  const previous: Version = fromHeader && last ? (newer(last, fromHeader) ? last : fromHeader) : (fromHeader ?? last ?? [0, 0]);

  const share = changedShare(before, after);
  const bump = bumpFor(share);
  const version = format(nextVersion(previous, bump));
  const unreadHeader = fromHeader ? undefined : headerValue;
  const note = fromHeader ? "" : ` (header ${headerValue === undefined ? "had no version" : `was ${tableCell(headerValue, 60)}`})`;
  const backfilled = !parts.section;
  const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const editRow = row([
    version,
    edit.at.toISOString().slice(0, 10),
    `${tableCell(edit.summary) || "Edited"}${backfilled ? "" : note}`,
    tableCell(edit.scope) || "whole document",
    `${bump} (${percent(share)})`,
  ]);
  const baseline = () =>
    row([format(previous), (edit.updatedAt || edit.at.toISOString()).slice(0, 10), `Baseline before the first tracked edit${note}`, "whole document", "-"]);

  let markdown: string;
  if (parts.table) {
    markdown = insertAt(after, parts.table.end, `\n${editRow}`);
  } else if (parts.heading) {
    markdown = insertAt(after, parts.heading.end, `\n\n${TABLE_HEAD}\n${baseline()}\n${editRow}`);
  } else {
    const section = `## Versions\n\n${TABLE_HEAD}\n${baseline()}\n${editRow}`;
    markdown = parts.firstSection
      ? insertAt(after, parts.firstSection.start, `${section}\n\n`)
      : `${after.trimEnd()}\n\n${section}\n`;
  }

  // The header table sits above the first section, so its offsets did not move.
  if (parts.header) {
    const synced = VERSION_ROW.test(headerText)
      ? headerText.replace(VERSION_ROW, (_, label: string) => `${label} ${version} |`)
      : `${headerText}\n| Version | ${version} |`;
    markdown = markdown.slice(0, parts.header.start) + synced + markdown.slice(parts.header.end);
  }

  return { markdown, version, previousVersion: format(previous), bump, changedShare: share, backfilled, unreadHeader };
}
