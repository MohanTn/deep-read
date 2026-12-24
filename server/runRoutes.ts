import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { RunError, type RunService } from "./runs.ts";
import { isLocalRequest } from "./saveAs.ts";

/** Routes that start and follow runs, under /api/v1. Errors use `{ error: { code, message, details, requestId } }`. */

export const RUN_ROUTE = /^\/api\/v1\/(?:documents\/([\w-]+)\/runs|runs\/([\w-]+)\/(lines|stop|replies))$/;

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    const parsed: unknown = JSON.parse(body || "{}");
    if (typeof parsed === "object" && parsed !== null) return parsed as Record<string, unknown>;
  } catch {
    // Reported below.
  }
  throw new RunError("VALIDATION_FAILED", "Request body is not a JSON object");
}

export function createRunRoutes(runs: RunService) {
  return async function handle(req: IncomingMessage, res: ServerResponse, match: RegExpMatchArray, query: URLSearchParams) {
    const [, docId, runId, action] = match;
    const method = req.method ?? "GET";
    const send = (code: number, data: unknown) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const fail = (status: number, code: string, message: string) =>
      send(status, { error: { code, message, details: [], requestId: `req_${randomUUID().slice(0, 8)}` } });
    try {
      if (!isLocalRequest(req)) throw new RunError("FORBIDDEN", "Runs only work from the reader on this machine.");
      if (docId && method === "GET") return send(200, await runs.list(docId));
      if (docId && method === "POST") return send(202, await runs.start(docId, await readBody(req)));
      if (action === "lines" && method === "GET") return send(200, await runs.lines(runId, Number(query.get("after")) || 0));
      if (action === "stop" && method === "POST") return send(200, await runs.stop(runId));
      if (action === "replies" && method === "POST") return send(202, await runs.reply(runId, (await readBody(req)).message));
      return fail(405, "VALIDATION_FAILED", "method not allowed");
    } catch (err) {
      if (err instanceof RunError) return fail(err.status, err.code, err.message);
      return fail(500, "INTERNAL", err instanceof Error ? err.message : String(err));
    }
  };
}
