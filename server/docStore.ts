import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

/** A fact-checked claim from deep research, located in the document by its exact text. */
export type Claim = {
  text: string;
  verdict: "supported" | "contradicted" | "unresolved";
  url?: string;
  quote?: string;
  note?: string;
};

const VERDICTS = new Set(["supported", "contradicted", "unresolved"]);

/** Validates claims from a request body, dropping malformed entries. Undefined when the body has none. */
export function toClaims(value: unknown): Claim[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const opt = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  return value.flatMap((c: unknown) => {
    if (typeof c !== "object" || c === null) return [];
    const r = c as Record<string, unknown>;
    if (typeof r.text !== "string" || !r.text.trim() || typeof r.verdict !== "string" || !VERDICTS.has(r.verdict)) return [];
    return [{ text: r.text, verdict: r.verdict as Claim["verdict"], url: opt(r.url), quote: opt(r.quote), note: opt(r.note) }];
  });
}

export type Doc = {
  id: string;
  title: string;
  markdown: string;
  versions: string[];
  updatedAt: string;
  /** Markdown file the document was opened from or last saved to, if any. */
  filePath?: string;
  /** Verdicts from the latest deep research runs. */
  claims?: Claim[];
  /** Id of the template the document follows, such as "prd". */
  template?: string;
  /** Git root the document was opened from or last implemented in. */
  repoPath?: string;
  /** Git root per repo named in the ticket plan of a multi-repo PRD. */
  repoPaths?: Record<string, string>;
};

export type DocSummary = Pick<Doc, "id" | "title" | "updatedAt" | "template">;

const MAX_VERSIONS = 100;

export function titleFrom(markdown: string): string {
  const heading = markdown.match(/^#{1,6}\s+(.+)$/m);
  if (heading) return heading[1].trim();
  const firstLine = markdown.trim().split("\n")[0] ?? "";
  return firstLine.slice(0, 80) || "Untitled";
}

export function createDocStore(dir: string) {
  const file = (id: string) => join(dir, `${id}.json`);
  const safeId = (id: string) => /^[\w-]+$/.test(id);

  async function save(doc: Doc): Promise<Doc> {
    await mkdir(dir, { recursive: true });
    // Write to a temporary file then rename, so a forced stop never leaves a partial document.
    const tmp = `${file(doc.id)}.${randomUUID().slice(0, 8)}.tmp`;
    await writeFile(tmp, JSON.stringify(doc, null, 2));
    await rename(tmp, file(doc.id));
    return doc;
  }

  async function get(id: string): Promise<Doc | undefined> {
    if (!safeId(id)) return undefined;
    try {
      return JSON.parse(await readFile(file(id), "utf8")) as Doc;
    } catch {
      return undefined;
    }
  }

  async function ids(): Promise<string[]> {
    await mkdir(dir, { recursive: true });
    return (await readdir(dir)).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
  }

  async function all(): Promise<Doc[]> {
    const docs = await Promise.all((await ids()).map(get));
    return docs.filter((d): d is Doc => d !== undefined);
  }

  return {
    get,
    ids,
    all,

    /** Where the document's JSON record lives on disk. */
    pathOf: file,

    async list(): Promise<DocSummary[]> {
      return (await all())
        .map(({ id, title, updatedAt, template }) => ({ id, title, updatedAt, template }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async create(markdown: string, title?: string, filePath?: string, template?: string, repoPath?: string): Promise<Doc> {
      const id = randomUUID().slice(0, 8);
      return save({ id, title: title || titleFrom(markdown), markdown, versions: [], updatedAt: new Date().toISOString(), filePath, template, repoPath });
    },

    async setFilePath(id: string, filePath: string): Promise<Doc | undefined> {
      const doc = await get(id);
      return doc && save({ ...doc, filePath });
    },

    /** Remembers where the document is implemented, for one repo of its ticket plan when `repo` is given. */
    async setRepoPath(id: string, repoPath: string, repo?: string): Promise<Doc | undefined> {
      const doc = await get(id);
      return doc && save(repo ? { ...doc, repoPaths: { ...doc.repoPaths, [repo]: repoPath } } : { ...doc, repoPath });
    },

    /** Rewrites the markdown without adding an undo step, for bookkeeping such as the header status row. */
    async replaceMarkdown(id: string, markdown: string, updatedAt = new Date().toISOString()): Promise<Doc | undefined> {
      const doc = await get(id);
      return doc && save({ ...doc, markdown, updatedAt });
    },

    /** Saves new markdown as a version. `claims`, when given, replaces the stored research verdicts. */
    async update(id: string, markdown: string, claims?: Claim[]): Promise<Doc | undefined> {
      const doc = await get(id);
      if (!doc) return undefined;
      const withClaims = claims ? { ...doc, claims } : doc;
      if (doc.markdown === markdown) return claims ? save(withClaims) : doc;
      const versions = [...doc.versions, doc.markdown].slice(-MAX_VERSIONS);
      return save({ ...withClaims, markdown, versions, updatedAt: new Date().toISOString() });
    },

    async undo(id: string): Promise<Doc | undefined> {
      const doc = await get(id);
      if (!doc || doc.versions.length === 0) return doc;
      const versions = doc.versions.slice(0, -1);
      const markdown = doc.versions[doc.versions.length - 1];
      return save({ ...doc, markdown, versions, updatedAt: new Date().toISOString() });
    },
  };
}

export type DocStore = ReturnType<typeof createDocStore>;
