import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Turn } from "./prompts.ts";

export type ChatScope =
  | { kind: "document" }
  | { kind: "selection"; label: string; passage: string; selection: string; start: number; nth?: number };
export type ChatSession = { id: string; scope: ChatScope; turns: Turn[]; updatedAt: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isIndex = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

/** Chat ids are file names, so nothing that could leave the folder is allowed. */
export const isChatId = (id: string) => /^[A-Za-z0-9_-]{1,40}$/.test(id);

function toScope(value: unknown): ChatScope | undefined {
  if (!isRecord(value)) return undefined;
  if (value.kind === "document") return { kind: "document" };
  const { kind, label, passage, selection, start, nth } = value;
  if (kind !== "selection" || typeof label !== "string" || typeof passage !== "string" || typeof selection !== "string") return undefined;
  if (!isIndex(start) || (nth !== undefined && !isIndex(nth))) return undefined;
  return { kind, label, passage, selection, start, nth };
}

function toTurns(value: unknown): Turn[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const turns = value.flatMap((turn: unknown) =>
    isRecord(turn) && typeof turn.question === "string" && typeof turn.answer === "string"
      ? [{ question: turn.question, answer: turn.answer }]
      : [],
  );
  return turns.length === value.length ? turns : undefined;
}

/** Validates a session from a request or a file. Undefined when the id, the scope or any turn is malformed. */
export function toChat(id: string, value: unknown): Omit<ChatSession, "updatedAt"> | undefined {
  if (!isChatId(id) || !isRecord(value)) return undefined;
  const scope = toScope(value.scope);
  const turns = toTurns(value.turns);
  return scope && turns && { id, scope, turns };
}

/** One file per session, apart from the document record, so a finishing answer never overwrites an edit. */
export function createChatStore(dir: string) {
  const file = (docId: string, id: string) => join(dir, docId, `${id}.json`);

  async function read(docId: string, id: string): Promise<ChatSession | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(file(docId, id), "utf8"));
      const chat = toChat(id, parsed);
      return chat && isRecord(parsed) && typeof parsed.updatedAt === "string" ? { ...chat, updatedAt: parsed.updatedAt } : undefined;
    } catch {
      return undefined;
    }
  }

  return {
    /** A document's sessions, newest first. Damaged files are skipped. */
    async list(docId: string): Promise<ChatSession[]> {
      let names: string[];
      try {
        names = await readdir(join(dir, docId));
      } catch (err) {
        if (isRecord(err) && err.code === "ENOENT") return [];
        throw err;
      }
      const chats = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => read(docId, n.slice(0, -5))));
      return chats.filter((c): c is ChatSession => c !== undefined).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async put(docId: string, chat: Omit<ChatSession, "updatedAt">): Promise<ChatSession> {
      const saved = { ...chat, updatedAt: new Date().toISOString() };
      await mkdir(join(dir, docId), { recursive: true });
      // Write to a temporary file then rename, so a forced stop never leaves a partial session.
      const tmp = `${file(docId, chat.id)}.${randomUUID().slice(0, 8)}.tmp`;
      await writeFile(tmp, JSON.stringify(saved, null, 2));
      await rename(tmp, file(docId, chat.id));
      return saved;
    },

    /** A missing file is fine, another tab may have deleted it. */
    remove: (docId: string, id: string): Promise<void> => rm(file(docId, id), { force: true }),
  };
}

export type ChatStore = ReturnType<typeof createChatStore>;
