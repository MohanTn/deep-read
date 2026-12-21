import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

export type Doc = {
  id: string;
  title: string;
  markdown: string;
  versions: string[];
  updatedAt: string;
};

export type DocSummary = Pick<Doc, "id" | "title" | "updatedAt">;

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
    await writeFile(file(doc.id), JSON.stringify(doc, null, 2));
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

  return {
    get,

    async list(): Promise<DocSummary[]> {
      await mkdir(dir, { recursive: true });
      const names = (await readdir(dir)).filter((n) => n.endsWith(".json"));
      const docs = await Promise.all(names.map((n) => get(n.slice(0, -5))));
      return docs
        .filter((d): d is Doc => d !== undefined)
        .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async create(markdown: string, title?: string): Promise<Doc> {
      const id = randomUUID().slice(0, 8);
      return save({ id, title: title || titleFrom(markdown), markdown, versions: [], updatedAt: new Date().toISOString() });
    },

    async update(id: string, markdown: string): Promise<Doc | undefined> {
      const doc = await get(id);
      if (!doc) return undefined;
      if (doc.markdown === markdown) return doc;
      const versions = [...doc.versions, doc.markdown].slice(-MAX_VERSIONS);
      return save({ ...doc, markdown, versions, updatedAt: new Date().toISOString() });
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
