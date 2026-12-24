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
  /** Git root the document was opened from or last implemented in. */
  repoPath?: string;
};
export type DocSummary = Pick<Doc, "id" | "title" | "updatedAt" | "template">;
export const STATUSES = ["draft", "in-review", "approved", "done"] as const;
export type Status = (typeof STATUSES)[number];
export type DocStatus = { path: string; status: Status; statusChangedAt: string };
export type StatusChange = {
  id: string;
  fromStatus: Status | null;
  toStatus: Status;
  actor: string;
  source: "reader" | "api" | "backfill";
  createdAt: string;
};

/** What a chat covers: the whole document, or a passage the reader selected text in. */
export type ChatScope =
  | { kind: "document" }
  | {
      kind: "selection";
      /** Such as "selection in §1 Problem statement". */
      label: string;
      /** Markdown of the blocks the selection touches. */
      passage: string;
      /** The selected text itself. */
      selection: string;
      /** Block index, a hint for finding the passage again. */
      start: number;
      /** Which copy of the selected text in the passage, from 0. Missing in older chats and after a rewrite. */
      nth?: number;
    };
export type SelectionScope = Extract<ChatScope, { kind: "selection" }>;
/** One saved list of turns. The agent has no memory, so these turns are all it knows of the chat. */
export type ChatSession = {
  /** Made by the browser, 1 to 40 characters of [A-Za-z0-9_-]. */
  id: string;
  scope: ChatScope;
  turns: Turn[];
  /** Set by the server on every save. */
  updatedAt: string;
};

export type AskMode ="ask" | "simplify" | "merge" | "start" | "research";
export type Health = { ok: boolean; agent: string; model?: string; version?: string };
/** A predefined document skeleton the start mode fills in. `short` is the sidebar tag, such as "PRD". */
export type TemplateSummary = { id: string; name: string; short: string; description: string };

export type RunState = "running" | "finished" | "failed" | "stopped" | "interrupted";
/** Claude Code implementing an approved PRD in a git worktree. */
export type Run = {
  id: string;
  docId: string;
  repoPath: string;
  worktree: string;
  branch: string;
  sessionId: string;
  state: RunState;
  /** Final agent message, or the error. */
  message?: string;
  startedAt: string;
  endedAt?: string;
  commands: string[];
  changedFiles: string[];
  /** Ticket id, absent for the whole PRD. */
  ticket?: string;
};
export type RunLine = { n: number; at: string; kind: "text" | "tool"; text: string };
/** A row of the ticket plan. The path and commands are suggestions for the repo it names. */
export type Ticket = { id: string; name: string; repo?: string; repoPath?: string; commands?: string[] };
export type RunSetup = { canStart: boolean; reason?: string; repoPath?: string; commands: string[]; tickets: Ticket[] };
export type RunOverview = { setup: RunSetup; runs: Run[] };
export type RunRequest = { repoPath: string; updatedAt: string; commands: string[]; ticket?: string };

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

/** The version fields are absent for documents without version history. */
export type AppliedEdit = {
  contentHash: string;
  version?: string;
  previousVersion?: string;
  bump?: "major" | "minor";
  changedShare?: number;
  /** Set when the edit was saved but its version bookkeeping failed. */
  versionError?: string;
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
  listChats: (docId: string) => fetch(`/api/docs/${docId}/chats`).then((r) => json<ChatSession[]>(r)),
  saveChat: (docId: string, { id, scope, turns }: ChatSession) =>
    fetch(`/api/docs/${docId}/chats/${id}`, send("PUT", { scope, turns })).then((r) => json<ChatSession>(r)),
  async deleteChat(docId: string, chatId: string): Promise<void> {
    const res = await fetch(`/api/docs/${docId}/chats/${chatId}`, send("DELETE"));
    if (!res.ok) throw new Error(await errorText(res));
  },
  blockMap: (id: string) => fetch(`/api/docs/${id}/blocks`).then((r) => json<{ contentHash: string }>(r)),
  proposeEdit: (id: string, baseHash: string, instruction: string, target: EditTarget) =>
    fetch(`/api/docs/${id}/edits`, send("POST", { baseHash, instruction, target })).then((r) => json<EditProposal>(r)),
  applyEdit: (id: string, editId: string) =>
    fetch(`/api/docs/${id}/edits/${editId}/applications`, send("POST", {})).then((r) => json<AppliedEdit>(r)),
  discardEdit: (id: string, editId: string) => fetch(`/api/docs/${id}/edits/${editId}`, send("DELETE")).then((r) => json<unknown>(r)),
  revertEdit: (id: string, editId: string) =>
    fetch(`/api/docs/${id}/reversions`, send("POST", { editId })).then((r) => json<{ contentHash: string }>(r)),
  health: () => fetch("/api/health").then((r) => json<Health>(r)),
  listTemplates: () => fetch("/api/templates").then((r) => json<TemplateSummary[]>(r)),

  /** The status of every document, following the pages. */
  async listStatuses(): Promise<DocStatus[]> {
    const all: DocStatus[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const page: { documents: DocStatus[]; nextCursor: string | null } = await fetch(`/api/v1/documents?limit=200${query}`).then((r) =>
        json<{ documents: DocStatus[]; nextCursor: string | null }>(r),
      );
      all.push(...page.documents);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  },
  getStatus: (id: string) => fetch(`/api/v1/documents/${id}/status`).then((r) => json<DocStatus>(r)),
  setStatus: (id: string, status: Status, expectedStatus: Status) =>
    fetch(`/api/v1/documents/${id}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-deep-read-source": "reader" },
      body: JSON.stringify({ status, expectedStatus }),
    }).then((r) => json<DocStatus>(r)),
  statusHistory: (id: string) =>
    fetch(`/api/v1/documents/${id}/status-history`).then((r) => json<{ history: StatusChange[] }>(r)),

  listRuns: (docId: string) => fetch(`/api/v1/documents/${docId}/runs`).then((r) => json<RunOverview>(r)),
  startRun: (docId: string, body: RunRequest) => fetch(`/api/v1/documents/${docId}/runs`, send("POST", body)).then((r) => json<Run>(r)),
  runLines: (runId: string, after: number) =>
    fetch(`/api/v1/runs/${runId}/lines?after=${after}`).then((r) => json<{ state: RunState; lines: RunLine[] }>(r)),
  stopRun: (runId: string) => fetch(`/api/v1/runs/${runId}/stop`, send("POST", {})).then((r) => json<Run>(r)),
  replyToRun: (runId: string, message: string) =>
    fetch(`/api/v1/runs/${runId}/replies`, send("POST", { message })).then((r) => json<Run>(r)),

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
