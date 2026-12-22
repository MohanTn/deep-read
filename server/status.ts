import { randomUUID } from "node:crypto";
import { access, constants, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { dirname } from "node:path";
import type { Doc, DocStore } from "./docStore.ts";

/**
 * Lifecycle status per document. The sidecar metadata file is the truth, the `Status` row of the document's
 * header table is kept in step with it.
 */

export const STATUSES = ["draft", "in-review", "approved", "done"] as const;
export type Status = (typeof STATUSES)[number];
export type Source = "reader" | "api" | "backfill";

export type StatusChange = {
  id: string;
  fromStatus: Status | null;
  toStatus: Status;
  actor: string;
  source: Source;
  createdAt: string;
};

/** `history` is ordered oldest first. */
export type StatusRecord = { path: string; status: Status; statusChangedAt: string; updatedAt: string; history: StatusChange[] };

type Metadata = { version: 1; documents: Record<string, StatusRecord> };

export type StatusEvent = { event: string; [key: string]: unknown };

export type StatusErrorCode = "VALIDATION_FAILED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL";
export type ErrorDetail = { field: string; issue: string };

const HTTP: Record<StatusErrorCode, number> = {
  VALIDATION_FAILED: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export class StatusError extends Error {
  readonly code: StatusErrorCode;
  readonly details: ErrorDetail[];
  constructor(code: StatusErrorCode, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.code = code;
    this.details = details;
  }
  get status() {
    return HTTP[this.code];
  }
}

export const HISTORY_MAX = 200;
const ALLOWED = `one of ${STATUSES.join(", ")}`;
const LABELS: Record<Status, string> = { draft: "Draft", "in-review": "In review", approved: "Approved", done: "Done" };

export const isStatus = (value: unknown): value is Status => STATUSES.some((s) => s === value);

/** Reads a hand written header value such as "In review". Null when it is none of the four. */
export function parseStatus(text: string): Status | null {
  const value = text.trim().toLowerCase().replace(/\s+/g, "-");
  return isStatus(value) ? value : null;
}

type Line = { text: string; start: number };

const FENCE = /^\s*(`{3,}|~{3,})/;

/** Rows of the `| Field | Value |` table that sits above the first section, without their line endings. */
function headerRows(markdown: string): Line[] {
  const rows: Line[] = [];
  let fence = "";
  let start = 0;
  for (const raw of markdown.split("\n")) {
    const text = raw.replace(/\r$/, "");
    const marker = text.match(FENCE)?.[1];
    if (rows.length) {
      if (!text.startsWith("|")) break;
      rows.push({ text, start });
    } else if (marker && !fence) fence = marker;
    else if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = "";
    else if (!fence) {
      if (/^##\s/.test(text)) break;
      if (/^\|\s*Field\s*\|\s*Value\s*\|/i.test(text)) rows.push({ text, start });
    }
    start += raw.length + 1;
  }
  return rows;
}

const STATUS_ROW = /^(\|[ \t]*Status[ \t]*\|[ \t]*)(.*?)([ \t]*\|[ \t]*)$/i;

/** The `Status` value of the header table, undefined when there is no such row. */
export function headerStatus(markdown: string): string | undefined {
  for (const { text } of headerRows(markdown)) {
    const match = text.match(STATUS_ROW);
    if (match) return match[2];
  }
  return undefined;
}

export type HeaderWrite = { markdown: string; previousRowValue: string | null; newRowValue: string; rowInserted: boolean };

/**
 * Rewrites only the value of the header `Status` row. With `insert`, a table lacking the row gets one after
 * `Document type`. Null when nothing needs to change.
 */
export function writeHeaderStatus(markdown: string, status: Status, insert = false): HeaderWrite | null {
  const rows = headerRows(markdown);
  const newRowValue = LABELS[status];
  for (const { text, start } of rows) {
    const match = text.match(STATUS_ROW);
    if (!match) continue;
    const [, label, value] = match;
    if (value === newRowValue) return null;
    const at = start + label.length;
    return { markdown: markdown.slice(0, at) + newRowValue + markdown.slice(at + value.length), previousRowValue: value, newRowValue, rowInserted: false };
  }
  if (!insert || !rows.length) return null;
  const after = rows.find((r) => /^\|\s*Document type\s*\|/i.test(r.text)) ?? rows[rows.length - 1];
  const at = after.start + after.text.length;
  const eol = markdown.startsWith("\r\n", at) ? "\r\n" : "\n";
  return { markdown: `${markdown.slice(0, at)}${eol}| Status | ${newRowValue} |${markdown.slice(at)}`, previousRowValue: null, newRowValue, rowInserted: true };
}

/** The local OS user name. Domain style names are cut at "@" so no email address is ever stored. */
export function localActor(name?: string): string {
  let user = name;
  if (user === undefined) {
    try {
      user = userInfo().username;
    } catch {
      user = "";
    }
  }
  return user.split("@")[0].slice(0, 64) || "local";
}

type Deps = {
  store: DocStore;
  /** Path of the sidecar metadata file. */
  file: string;
  /** Keeps the header `Status` row in step with the sidecar. */
  headerSync?: boolean;
  onEvent?: (event: StatusEvent) => void;
  actor?: string;
};

export function createStatusService({ store, file, headerSync = true, onEvent = () => {}, actor = localActor() }: Deps) {
  const emit = (event: string, detail: Record<string, unknown>) => onEvent({ event, ...detail, timestamp: new Date().toISOString() });

  /** Writes to the sidecar run one at a time, so no change is lost between its read and its write. */
  let queue: Promise<unknown> = Promise.resolve();
  function locked<T>(run: () => Promise<T>): Promise<T> {
    const next = queue.then(run, run);
    queue = next.catch(() => {});
    return next;
  }

  /** A missing file is an empty store. An unreadable one throws, so it is never overwritten. */
  async function read(): Promise<Metadata> {
    let text: string;
    try {
      text = await readFile(file, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, documents: {} };
      throw err;
    }
    const data = JSON.parse(text) as Metadata;
    if (data?.version !== 1 || typeof data.documents !== "object" || !data.documents) throw new Error("Unknown metadata format");
    return data;
  }

  async function write(data: Metadata) {
    await mkdir(dirname(file), { recursive: true });
    const tmp = `${file}.${randomUUID().slice(0, 8)}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2));
    await rename(tmp, file);
  }

  const change = (fromStatus: Status | null, toStatus: Status, source: Source, createdAt: string): StatusChange => ({
    id: randomUUID(),
    fromStatus,
    toStatus,
    actor,
    source,
    createdAt,
  });

  /** Adds a record, read from the header row, for each document without one. */
  function backfill(data: Metadata, docs: Doc[]) {
    const started = Date.now();
    const now = new Date().toISOString();
    let scanned = 0;
    let parsed = 0;
    for (const doc of docs) {
      if (data.documents[doc.id]) continue;
      const found = parseStatus(headerStatus(doc.markdown) ?? "");
      const status = found ?? "draft";
      scanned++;
      if (found) parsed++;
      data.documents[doc.id] = { path: doc.id, status, statusChangedAt: now, updatedAt: now, history: [change(null, status, "backfill", now)] };
    }
    return { documentsScanned: scanned, parsedFromHeader: parsed, defaultedToDraft: scanned - parsed, durationMs: Date.now() - started };
  }

  /** What is shown for a document when the sidecar cannot be read. */
  const fallback = (doc: Doc): StatusRecord => ({ path: doc.id, status: "draft", statusChangedAt: doc.updatedAt, updatedAt: doc.updatedAt, history: [] });

  /**
   * Records for the given documents, backfilling missing ones. `prune` also drops records of deleted documents.
   * Never throws: reading documents must work when the sidecar does not.
   */
  function records(load: () => Promise<Doc[]>, prune?: () => Promise<string[]>) {
    return locked(async () => {
      const docs = await load();
      let data: Metadata;
      try {
        data = await read();
      } catch (err) {
        emit("document_status_store_failed", { reason: String(err) });
        return { docs, of: fallback };
      }
      const counts = backfill(data, docs);
      let dirty = counts.documentsScanned > 0;
      if (prune) {
        const ids = new Set(await prune());
        for (const id of Object.keys(data.documents)) {
          if (ids.has(id)) continue;
          delete data.documents[id];
          dirty = true;
        }
      }
      if (dirty) {
        try {
          await write(data);
          if (counts.documentsScanned) emit("document_status_backfilled", counts);
        } catch (err) {
          emit("document_status_store_failed", { reason: String(err) });
        }
      }
      return { docs, of: (doc: Doc) => data.documents[doc.id] ?? fallback(doc) };
    });
  }

  async function load(id: string): Promise<Doc> {
    if (!/^[\w-]+$/.test(id)) throw new StatusError("FORBIDDEN", "The path is outside the document library.");
    const doc = await store.get(id);
    if (!doc) throw new StatusError("NOT_FOUND", "Document does not exist");
    return doc;
  }

  return {
    /** Every document with its status, unfiltered. */
    async list() {
      const { docs, of } = await records(store.all, store.ids);
      return docs.map((doc) => ({ doc, record: of(doc) }));
    },

    async get(id: string): Promise<StatusRecord> {
      const doc = await load(id);
      const { of } = await records(async () => [doc]);
      return of(doc);
    },

    /** The stored history, oldest first. Unlike `get`, an unreadable sidecar is an error here. */
    async history(id: string): Promise<StatusChange[]> {
      const record = await this.get(id);
      if (!record.history.length) await read();
      return record.history;
    },

    async change(id: string, input: { status?: unknown; expectedStatus?: unknown }, source: Source) {
      const started = Date.now();
      const { status, expectedStatus } = input;
      if (!isStatus(status)) throw new StatusError("VALIDATION_FAILED", "Status is invalid", [{ field: "status", issue: ALLOWED }]);
      if (expectedStatus !== undefined && !isStatus(expectedStatus)) {
        throw new StatusError("VALIDATION_FAILED", "Expected status is invalid", [{ field: "expectedStatus", issue: ALLOWED }]);
      }
      return locked(async () => {
        const doc = await load(id);
        const data = await read();
        backfill(data, [doc]);
        const record = data.documents[id];
        const previousStatus = record.status;
        if (expectedStatus !== undefined && expectedStatus !== previousStatus) {
          throw new StatusError("CONFLICT", `The status is now ${LABELS[previousStatus]}, reload and try again.`);
        }
        if (status === previousStatus) throw new StatusError("CONFLICT", `The document is already ${LABELS[status]}.`);

        const header = headerSync ? writeHeaderStatus(doc.markdown, status, true) : null;
        if (header) {
          await access(store.pathOf(id), constants.W_OK).catch(() => {
            throw new StatusError("FORBIDDEN", "The document is read-only.");
          });
          await store.replaceMarkdown(id, header.markdown);
        }

        // Kept monotonic within the history, even if the clock moved back.
        const last = record.history.at(-1)?.createdAt ?? "";
        const now = new Date().toISOString();
        const at = now > last ? now : last;
        data.documents[id] = {
          ...record,
          status,
          statusChangedAt: at,
          updatedAt: at,
          history: [...record.history, change(previousStatus, status, source, at)].slice(-HISTORY_MAX),
        };
        try {
          await write(data);
        } catch (err) {
          if (header) await store.replaceMarkdown(id, doc.markdown, doc.updatedAt);
          throw err;
        }

        if (header) {
          const { previousRowValue, newRowValue, rowInserted } = header;
          emit("document_status_header_reconciled", { path: id, previousRowValue, newRowValue, rowInserted });
        }
        emit("document_status_changed", { path: id, fromStatus: previousStatus, toStatus: status, source, durationMs: Date.now() - started });
        return { path: id, status, previousStatus, statusChangedAt: at, headerRowUpdated: !!header };
      });
    },

    /** The markdown to save for a document: a header row that disagrees with the stored status is put right. */
    async reconcile(id: string, markdown: string): Promise<string> {
      if (!headerSync) return markdown;
      const record = await read().then((data) => data.documents[id], () => undefined);
      const header = record && writeHeaderStatus(markdown, record.status);
      if (!header) return markdown;
      const { previousRowValue, newRowValue, rowInserted } = header;
      emit("document_status_header_reconciled", { path: id, previousRowValue, newRowValue, rowInserted });
      return header.markdown;
    },
  };
}

export type StatusService = ReturnType<typeof createStatusService>;

/** The document store with every content write keeping the header `Status` row in step. */
export function withStatusSync(store: DocStore, status: StatusService): DocStore {
  return {
    ...store,
    async update(id, markdown, claims) {
      return store.update(id, await status.reconcile(id, markdown), claims);
    },
    async undo(id) {
      const doc = await store.undo(id);
      if (!doc) return doc;
      const markdown = await status.reconcile(id, doc.markdown);
      return markdown === doc.markdown ? doc : store.replaceMarkdown(id, markdown);
    },
  };
}
