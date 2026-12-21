import type { Turn } from "./blocks";

export type Doc = { id: string; title: string; markdown: string; versions: string[]; updatedAt: string };
export type DocSummary = Pick<Doc, "id" | "title" | "updatedAt">;
export type AskMode = "ask" | "simplify" | "merge" | "start";

export type AskBody = {
  mode: AskMode;
  document?: string;
  passage?: string;
  selection?: string;
  question?: string;
  history?: Turn[];
};

export const ERROR_MARKER = "[deep-read error]";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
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
  createDoc: (markdown: string, title?: string) => fetch("/api/docs", send("POST", { markdown, title })).then((r) => json<Doc>(r)),
  saveDoc: (id: string, markdown: string) => fetch(`/api/docs/${id}`, send("PUT", { markdown })).then((r) => json<Doc>(r)),
  undoDoc: (id: string) => fetch(`/api/docs/${id}/undo`, send("POST")).then((r) => json<Doc>(r)),
  health: () => fetch("/api/health").then((r) => json<{ ok: boolean; agent: string }>(r)),

  /** Streams the agent's answer, calling onText with the full text so far. Resolves with the final text. */
  async ask(body: AskBody, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
    const res = await fetch("/api/ask", { ...send("POST", body), signal });
    if (!res.ok || !res.body) throw new Error(`${res.status} ${await res.text()}`);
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
