import type { Turn } from "./blocks";

export type Verdict = "supported" | "contradicted" | "unresolved";

/** A fact-checked claim from deep research, located in the document by its exact text. */
export type Claim = { text: string; verdict: Verdict; url?: string; quote?: string; note?: string };

export type Doc = {
  id: string;
  title: string;
  markdown: string;
  versions: string[];
  updatedAt: string;
  /** Markdown file the document was opened from or last saved to. */
  filePath?: string;
  /** Where the server keeps the document record. */
  storePath?: string;
  claims?: Claim[];
  /** Id of the template the document follows. */
  template?: string;
};
export type DocSummary = Pick<Doc, "id" | "title" | "updatedAt" | "template">;
export type AskMode = "ask" | "simplify" | "merge" | "start" | "research";
export type Health = { ok: boolean; agent: string; model?: string; version?: string };
/** A predefined document skeleton the start mode fills in. `short` is the sidebar tag, such as "PRD". */
export type TemplateSummary = { id: string; name: string; short: string; description: string };

/** Thrown by saveAs when the target exists and overwrite was not confirmed. */
export class FileExistsError extends Error {
  readonly path: string;
  constructor(path: string) {
    super(path);
    this.path = path;
  }
}

export type AskBody = {
  mode: AskMode;
  document?: string;
  passage?: string;
  selection?: string;
  question?: string;
  history?: Turn[];
  /** Template id for the start mode. */
  template?: string;
};

export type EditTarget = { kind: "block" | "section"; blockId: string } | { kind: "scattered" };

/** One previewed change: `oldText` is replaced by `newText`. */
export type EditOperation = {
  blockId: string;
  kind: "replace" | "insertAfter" | "delete";
  find?: string;
  newText?: string;
  oldText: string;
};

export type EditProposal = {
  editId: string;
  status: "proposed" | "applied" | "discarded" | "reverted";
  baseHash: string;
  operations: EditOperation[];
  /** Sections the model says may now be out of date. It never edits them. */
  notes: string[];
};

export const ERROR_MARKER = "[deep-read error]";

/** The server's `{ error }` message when there is one, else the status and raw body. */
async function errorText(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === "object" && body !== null && "error" in body) {
      const { error } = body;
      // Edit endpoints answer `{ error: { code, message } }`, the rest answer `{ error: "text" }`.
      if (typeof error === "object" && error !== null && "message" in error) return String(error.message);
      return String(error);
    }
  } catch {
    // Not JSON, fall through to the raw text.
  }
  return `${res.status} ${text}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(await errorText(res));
  return (await res.json()) as T;
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  listDocs: () => fetch("/api/docs").then((r) => json<DocSummary[]>(r)),
  getDoc: (id: string) => fetch(`/api/docs/${id}`).then((r) => json<Doc>(r)),
  createDoc: (markdown: string, title?: string, template?: string) =>
    fetch("/api/docs", send("POST", { markdown, title, template })).then((r) => json<Doc>(r)),
  saveDoc: (id: string, markdown: string, claims?: Claim[]) =>
    fetch(`/api/docs/${id}`, send("PUT", { markdown, claims })).then((r) => json<Doc>(r)),
  undoDoc: (id: string) => fetch(`/api/docs/${id}/undo`, send("POST")).then((r) => json<Doc>(r)),
  blockMap: (id: string) => fetch(`/api/docs/${id}/blocks`).then((r) => json<{ contentHash: string }>(r)),
  proposeEdit: (id: string, baseHash: string, instruction: string, target: EditTarget) =>
    fetch(`/api/docs/${id}/edits`, send("POST", { baseHash, instruction, target })).then((r) => json<EditProposal>(r)),
  applyEdit: (id: string, editId: string) =>
    fetch(`/api/docs/${id}/edits/${editId}/applications`, send("POST", {})).then((r) => json<{ contentHash: string }>(r)),
  discardEdit: (id: string, editId: string) => fetch(`/api/docs/${id}/edits/${editId}`, send("DELETE")).then((r) => json<unknown>(r)),
  revertEdit: (id: string, editId: string) =>
    fetch(`/api/docs/${id}/reversions`, send("POST", { editId })).then((r) => json<{ contentHash: string }>(r)),
  health: () => fetch("/api/health").then((r) => json<Health>(r)),
  listTemplates: () => fetch("/api/templates").then((r) => json<TemplateSummary[]>(r)),

  async saveAs(id: string, path: string, overwrite = false): Promise<Doc> {
    const res = await fetch(`/api/docs/${id}/save-as`, send("POST", { path, overwrite }));
    if (res.status === 409) {
      const body: unknown = await res.json();
      throw new FileExistsError(typeof body === "object" && body !== null && "path" in body ? String(body.path) : path);
    }
    return json<Doc>(res);
  },

  /** Streams the agent's answer, calling onText with the full text so far. Resolves with the final text. */
  async ask(body: AskBody, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
    const res = await fetch("/api/ask", { ...send("POST", body), signal });
    if (!res.ok || !res.body) throw new Error(await errorText(res));
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += value;
      onText(text);
    }
    const errorAt = text.indexOf(ERROR_MARKER);
    if (errorAt >= 0) throw new Error(text.slice(errorAt + ERROR_MARKER.length).trim());
    return text;
  },
};
