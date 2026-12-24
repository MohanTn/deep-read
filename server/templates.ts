import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

/** A predefined document skeleton from templates/<id>.md. */
/** `order` sets where the template is listed, lowest first. */
export type Template = { id: string; name: string; short: string; description: string; order: number; body: string };
export type TemplateSummary = Omit<Template, "body">;

export const TEMPLATES_DIR = fileURLToPath(new URL("../templates", import.meta.url));

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const SECTION = /^##[ \t]+(.+?)[ \t]*$/;
/** Sections a later step may append, such as the References list deep research builds. */
const ALLOWED_EXTRA = new Set(["References"]);
/** Documents written before version history join it on their next edit, so they may lack the section. */
const OPTIONAL = new Set(["Versions"]);

export function parseTemplate(id: string, raw: string): Template {
  const match = raw.match(FRONT_MATTER);
  const meta: Record<string, string> = {};
  for (const line of match ? match[1].split(/\r?\n/) : []) {
    const at = line.indexOf(":");
    if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  const body = (match ? raw.slice(match[0].length) : raw).trim();
  const name = meta.name || id;
  const order = Number(meta.order);
  return {
    id,
    name,
    short: meta.short || name,
    description: meta.description ?? "",
    order: Number.isFinite(order) && meta.order ? order : Number.MAX_SAFE_INTEGER,
    body: `${body}\n`,
  };
}

/** Every template in the folder, by `order` and then id. A missing folder means no templates. */
export async function loadTemplates(dir: string = TEMPLATES_DIR): Promise<Template[]> {
  const files = await readdir(dir).catch(() => []);
  const names = files.filter((f) => f.endsWith(".md"));
  const templates = await Promise.all(names.map(async (f) => parseTemplate(basename(f, ".md"), await readFile(join(dir, f), "utf8"))));
  return templates.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export async function loadTemplate(id: string, dir: string = TEMPLATES_DIR): Promise<Template | undefined> {
  return (await loadTemplates(dir)).find((t) => t.id === id);
}

/** Lines outside fenced code blocks, so headings or braces inside code samples are ignored. */
export function proseLines(markdown: string): string[] {
  const out: string[] = [];
  let fence = "";
  for (const line of markdown.split(/\r?\n/)) {
    const marker = line.match(FENCE)?.[1];
    if (marker && !fence) fence = marker;
    else if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = "";
    else if (!fence) out.push(line);
  }
  return out;
}

export function sectionsOf(markdown: string): string[] {
  return proseLines(markdown).flatMap((line) => line.match(SECTION)?.[1] ?? []);
}

/** Ways the document departs from the template's skeleton. Empty when it matches. */
export function checkDocument(markdown: string, template: Template): string[] {
  const expected = sectionsOf(template.body);
  const actual = sectionsOf(markdown);
  const problems: string[] = [];
  for (const s of expected) if (!actual.includes(s) && !OPTIONAL.has(s)) problems.push(`Missing section: ## ${s}`);
  for (const s of actual) if (!expected.includes(s) && !ALLOWED_EXTRA.has(s)) problems.push(`Section not in the template: ## ${s}`);
  const present = actual.filter((s) => expected.includes(s));
  const wanted = expected.filter((s) => present.includes(s));
  if (present.join("\n") !== wanted.join("\n")) problems.push(`Sections are out of order. Expected: ${wanted.join(" | ")}`);
  const prose = proseLines(markdown).join("\n").replace(/`[^`\n]*`/g, "");
  const placeholders = [...new Set(prose.match(/\{\{[^}\n]*\}\}/g) ?? [])];
  if (placeholders.length) problems.push(`Unfilled placeholders: ${placeholders.slice(0, 5).join(", ")}`);
  if (prose.includes("<!--")) problems.push("Template guidance comments remain. Delete every <!-- ... --> comment.");
  return problems;
}
