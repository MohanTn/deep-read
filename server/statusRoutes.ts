import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { isLoopback } from "./saveAs.ts";
import { isStatus, STATUSES, StatusError, type StatusEvent, type StatusService } from "./status.ts";

/** Routes of the document status API under /api/v1. Errors use `{ error: { code, message, details, requestId } }`. */

export const STATUS_ROUTE = /^\/api\/v1\/documents(?:\/([^/]+)\/(status|status-history))?$/;

const RATE_LIMIT = 600;
const WINDOW_MS = 60_000;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const invalid = (field: string, issue: string) => new StatusError("VALIDATION_FAILED", `${field} is invalid`, [{ field, issue }]);

function page<T>(items: T[], query: URLSearchParams) {
  const rawLimit = query.get("limit");
  const limit = rawLimit === null ? DEFAULT_LIMIT : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw invalid("limit", `an integer from 1 to ${MAX_LIMIT}`);
  const cursor = query.get("cursor");
  let from = 0;
  if (cursor !== null) {
    const match = Buffer.from(cursor, "base64url").toString().match(/^o:(\d+)$/);
    if (!match) throw invalid("cursor", "a nextCursor from an earlier response");
    from = Number(match[1]);
  }
  const to = from + limit;
  return { items: items.slice(from, to), nextCursor: to < items.length ? Buffer.from(`o:${to}`).toString("base64url") : null };
}

async function listDocuments(status: StatusService, query: URLSearchParams) {
  const wanted = query.get("status")?.split(",");
  if (wanted && !wanted.every(isStatus)) throw invalid("status", `a comma separated subset of ${STATUSES.join(", ")}`);
  const sort = query.get("sort") ?? "updatedAt";
  if (sort !== "updatedAt" && sort !== "statusChangedAt") throw invalid("sort", "statusChangedAt or updatedAt");

  const all = (await status.list()).map(({ doc, record }) => ({
    path: doc.id,
    title: doc.title,
    template: doc.template,
    status: record.status,
    statusChangedAt: record.statusChangedAt,
    updatedAt: doc.updatedAt,
  }));
  const count = (s: string) => all.filter((d) => d.status === s).length;
  const matching = all.filter((d) => !wanted || wanted.includes(d.status)).sort((a, b) => b[sort].localeCompare(a[sort]));
  const { items, nextCursor } = page(matching, query);
  return { documents: items, counts: { draft: count("draft"), inReview: count("in-review"), approved: count("approved"), done: count("done") }, nextCursor };
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    const parsed: unknown = JSON.parse(body || "{}");
    if (typeof parsed === "object" && parsed !== null) return parsed as Record<string, unknown>;
  } catch {
    // Reported below.
  }
  throw new StatusError("VALIDATION_FAILED", "Request body is not a JSON object");
}

export function createStatusRoutes(status: StatusService, onEvent: (event: StatusEvent) => void = () => {}) {
  const clients = new Map<string, { since: number; count: number }>();

  /** Seconds to wait when the client is over its limit, else 0. */
  function throttle(client: string): number {
    const now = Date.now();
    let window = clients.get(client);
    if (!window || now - window.since >= WINDOW_MS) clients.set(client, (window = { since: now, count: 0 }));
    return ++window.count > RATE_LIMIT ? Math.ceil((window.since + WINDOW_MS - now) / 1000) : 0;
  }

  return async function handle(req: IncomingMessage, res: ServerResponse, match: RegExpMatchArray, query: URLSearchParams) {
    const [, rawId, resource] = match;
    const method = req.method ?? "GET";
    const requestId = `req_${randomUUID().slice(0, 8)}`;
    const send = (code: number, data: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(code, { "content-type": "application/json", ...headers });
      res.end(JSON.stringify(data));
    };
    let id = rawId;
    let requested: unknown;
    try {
      if (!isLoopback(req.socket.remoteAddress)) throw new StatusError("FORBIDDEN", "Document status only works from this machine.");
      const wait = throttle(req.socket.remoteAddress ?? "");
      if (wait) {
        const error = { code: "RATE_LIMITED", message: "Too many requests", details: [], requestId };
        return send(429, { error }, { "retry-after": String(wait) });
      }
      if (rawId !== undefined) {
        try {
          id = decodeURIComponent(rawId);
        } catch {
          throw new StatusError("FORBIDDEN", "The path is outside the document library.");
        }
      }
      if (!resource && method === "GET") return send(200, await listDocuments(status, query));
      if (resource === "status" && method === "GET") {
        const record = await status.get(id);
        const allowedTransitions = STATUSES.filter((s) => s !== record.status);
        return send(200, { path: id, status: record.status, statusChangedAt: record.statusChangedAt, allowedTransitions });
      }
      if (resource === "status" && method === "PATCH") {
        const body = await readBody(req);
        requested = body.status;
        const source = req.headers["x-deep-read-source"] === "reader" ? "reader" : "api";
        return send(200, await status.change(id, body, source));
      }
      if (resource === "status-history" && method === "GET") {
        const newestFirst = [...(await status.history(id))].reverse();
        const { items, nextCursor } = page(newestFirst, query);
        return send(200, { path: id, history: items, nextCursor });
      }
      return send(405, { error: { code: "VALIDATION_FAILED", message: "method not allowed", details: [], requestId } });
    } catch (err) {
      const known = err instanceof StatusError ? err : new StatusError("INTERNAL", "Document status could not be read or written.");
      if (method === "PATCH") {
        onEvent({ event: "document_status_change_failed", path: id, requestedStatus: requested, errorCode: known.code, httpStatus: known.status, timestamp: new Date().toISOString() });
      }
      return send(known.status, { error: { code: known.code, message: known.message, details: known.details, requestId } });
    }
  };
}
