import type { IncomingMessage, ServerResponse } from "node:http";
import { isChatId, toChat, type ChatStore } from "./chatStore.ts";
import type { DocStore } from "./docStore.ts";

/** Routes of a document's saved chat sessions. Errors use `{ error: "text" }`, as the other /api/docs routes do. */

export const CHAT_ROUTE = /^\/api\/docs\/([\w-]+)\/chats(?:\/([^/]+))?$/;

/** The decoded id. Undecodable input comes back as it is, which the id check then rejects. */
function decodeId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** The parsed body, undefined when it is not JSON. */
async function readBody(req: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

export function createChatRoutes(docs: Pick<DocStore, "get">, chats: ChatStore) {
  return async function handle(req: IncomingMessage, res: ServerResponse, match: RegExpMatchArray) {
    const [, docId, rawId] = match;
    const send = (code: number, data: unknown) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (!(await docs.get(docId))) return send(404, { error: "not found" });
    if (rawId === undefined) {
      return req.method === "GET" ? send(200, await chats.list(docId)) : send(405, { error: "method not allowed" });
    }
    const id = decodeId(rawId);
    if (req.method === "PUT") {
      const chat = toChat(id, await readBody(req));
      return chat ? send(200, await chats.put(docId, chat)) : send(400, { error: "a valid chat id, scope and at least one turn are required" });
    }
    if (req.method === "DELETE") {
      if (!isChatId(id)) return send(404, { error: "not found" });
      await chats.remove(docId, id);
      res.writeHead(204);
      res.end();
      return;
    }
    return send(405, { error: "method not allowed" });
  };
}
