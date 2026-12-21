import type { Claim, Verdict } from "./api";
import { replaceBlocks, stripWrappingFence } from "./blocks";
import { normalizeText } from "./textRanges";

export type Source = { n: number; title: string; url: string; site?: string };

export type ResearchResult = { document: string; sources: Source[]; claims: Claim[]; changes: string };

/** One numbered entry of a document's References list. */
export type Reference = { n: number; title: string; url: string; detail: string };

/** Block range of the passage a scoped research run checked. */
export type ResearchScope = { start: number; end: number };

const VERDICTS: ReadonlySet<string> = new Set<Verdict>(["supported", "contradicted", "unresolved"]);
const CITATION = /\[\[(\d+)\]\]\(([^)\s]+)\)/g;
const REF_HEADING = /^#{1,6}[ \t]+References[ \t]*$/im;
const REF_ITEM = /^\s*(\d+)\.\s+\[([^\]]+)\]\(([^)\s]+)\)[,.;:\s]*(.*)$/;

const lastTag = (text: string, tag: string) => {
  const matches = [...text.matchAll(new RegExp(`<${tag}>\\s*([\\s\\S]*?)\\s*</${tag}>`, "g"))];
  return matches.length ? matches[matches.length - 1][1] : null;
};

function jsonArray(text: string | null): Record<string, unknown>[] {
  if (!text) return [];
  try {
    const parsed: unknown = JSON.parse(stripWrappingFence(text.replace(/^```json/, "```")));
    return Array.isArray(parsed) ? parsed.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [];
  } catch {
    return [];
  }
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Pull the corrected text, sources, claim verdicts and change list out of a research reply, or null without a document. */
export function parseResearch(text: string): ResearchResult | null {
  const document = lastTag(text, "document");
  if (!document?.trim()) return null;
  const sources = jsonArray(lastTag(text, "sources")).flatMap((s, i) => {
    const url = str(s.url);
    return url ? [{ n: typeof s.n === "number" ? s.n : i + 1, title: str(s.title) ?? url, url, site: str(s.site) }] : [];
  });
  const claims = jsonArray(lastTag(text, "claims")).flatMap((c): Claim[] => {
    const claimText = str(c.text);
    const verdict = str(c.verdict);
    if (!claimText || !verdict || !VERDICTS.has(verdict)) return [];
    return [{ text: claimText, verdict: verdict as Verdict, url: str(c.url), quote: str(c.quote), note: str(c.note) }];
  });
  return { document: stripWrappingFence(document) + "\n", sources, claims, changes: lastTag(text, "changes") ?? "" };
}

/** Research progress lines, without the final tagged output, so the log stays readable while streaming. */
export function researchLog(text: string): string {
  const cut = text.indexOf("<document>");
  return (cut >= 0 ? text.slice(0, cut) : text).trim();
}

/** Split a document into its body and the entries of its References section (heading to the next heading or the end). */
export function parseReferences(markdown: string): { body: string; refs: Reference[] } {
  const match = REF_HEADING.exec(markdown);
  if (!match) return { body: markdown, refs: [] };
  const after = markdown.slice(match.index + match[0].length);
  const next = after.search(/^#{1,6}[ \t]+\S/m);
  const section = next >= 0 ? after.slice(0, next) : after;
  const rest = next >= 0 ? after.slice(next) : "";
  const refs = section.split("\n").flatMap((line) => {
    const m = REF_ITEM.exec(line);
    return m ? [{ n: Number(m[1]), title: m[2], url: m[3], detail: m[4].trim() }] : [];
  });
  const body = [markdown.slice(0, match.index).trimEnd(), rest.trim()].filter(Boolean).join("\n\n");
  return { body, refs };
}

/**
 * Merge a research result into the document: replace the whole text (or only the scoped passage),
 * renumber every [[n]](url) citation by first use, and rebuild one References list from old and new sources.
 */
export function applyResearch(original: string, result: ResearchResult, scope: ResearchScope | null): string {
  const corrected = parseReferences(result.document).body.trim();
  const merged = scope ? replaceBlocks(original, scope.start, scope.end, corrected) : corrected;
  const { body } = parseReferences(merged);
  const existing = parseReferences(original).refs;

  const catalog = new Map<string, { title: string; detail: string }>();
  // Titles the agent wrote into its own References list are the fallback when <sources> is missing.
  for (const r of parseReferences(result.document).refs) catalog.set(r.url, { title: r.title, detail: r.detail });
  for (const s of result.sources) catalog.set(s.url, { title: s.title, detail: s.site ?? "" });
  for (const r of existing) catalog.set(r.url, { title: r.title, detail: r.detail });

  const order: string[] = [];
  const numbered = body.replace(CITATION, (_m, _n: string, url: string) => {
    if (!order.includes(url)) order.push(url);
    return `[[${order.indexOf(url) + 1}]](${url})`;
  });
  // Older references nobody cites any more are kept at the end rather than silently dropped.
  for (const r of existing) if (!order.includes(r.url)) order.push(r.url);
  if (order.length === 0) return numbered.trimEnd() + "\n";

  const list = order.map((url, i) => {
    const entry = catalog.get(url) ?? { title: url, detail: "" };
    return `${i + 1}. [${entry.title}](${url})${entry.detail ? `, ${entry.detail}` : ""}`;
  });
  return `${numbered.trimEnd()}\n\n## References\n\n${list.join("\n")}\n`;
}

/** Markdown reduced to roughly the text a reader sees, for matching claim text. */
const plainText = (markdown: string) =>
  normalizeText(
    markdown
      .replace(CITATION, "")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`#>~]/g, ""),
  );

/**
 * Whole-document research replaces all verdicts. A passage run replaces the verdicts for that passage
 * (`replaced` is its markdown before the run) and keeps the rest.
 */
export function mergeClaims(previous: Claim[] = [], next: Claim[], scope: ResearchScope | null, replaced = ""): Claim[] {
  if (!scope) return next;
  const fresh = new Set(next.map((c) => c.text));
  const old = plainText(replaced);
  return [...previous.filter((c) => !fresh.has(c.text) && !(old && old.includes(normalizeText(c.text)))), ...next];
}
