import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAgentRunner, resolveAgent, type RunAgent } from "./agent.ts";
import { createDocStore, type DocStore } from "./docStore.ts";
import { buildPrompt, type AskRequest } from "./prompts.ts";

type Deps = { store: DocStore; runAgent: RunAgent; staticDir: string; agentName: string };

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let body = "";
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  const parsed: unknown = JSON.parse(body);
  return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

async function serveStatic(res: ServerResponse, staticDir: string, pathname: string) {
  const root = resolve(staticDir);
  const target = normalize(join(root, pathname === "/" ? "index.html" : pathname));
  const file = target.startsWith(root) ? target : join(root, "index.html");
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    try {
      const index = await readFile(join(root, "index.html"));
      res.writeHead(200, { "content-type": MIME[".html"] });
      res.end(index);
    } catch {
      res.writeHead(503, { "content-type": "text/plain" });
      res.end("UI not built. Run `npm run build` in the deep-read folder.");
    }
  }
}

async function handleAsk(req: IncomingMessage, res: ServerResponse, runAgent: RunAgent) {
  const body = await readJson(req);
  const mode = str(body.mode);
  if (mode !== "ask" && mode !== "simplify" && mode !== "merge" && mode !== "start") {
    return sendJson(res, 400, { error: "invalid mode" });
  }
  const askReq: AskRequest = {
    mode,
    document: str(body.document),
    passage: str(body.passage),
    selection: str(body.selection),
    question: str(body.question),
    history: Array.isArray(body.history) ? (body.history as AskRequest["history"]) : [],
  };
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" });
  try {
    await runAgent(buildPrompt(askReq), (text) => res.write(text), controller.signal);
    res.end();
  } catch (err) {
    // Headers are already sent, so the error travels in-band with a marker the client recognises.
    res.end(`\n\n[deep-read error] ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function createApp({ store, runAgent, staticDir, agentName }: Deps) {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const method = req.method ?? "GET";
    const docMatch = path.match(/^\/api\/docs\/([\w-]+)(\/undo)?$/);
    try {
      if (path === "/api/health") return sendJson(res, 200, { ok: true, agent: agentName, pid: process.pid });
      if (path === "/api/ask" && method === "POST") return await handleAsk(req, res, runAgent);
      if (path === "/api/docs" && method === "GET") return sendJson(res, 200, await store.list());
      if (path === "/api/docs" && method === "POST") {
        const body = await readJson(req);
        const markdown = str(body.markdown);
        if (!markdown) return sendJson(res, 400, { error: "markdown is required" });
        return sendJson(res, 201, await store.create(markdown, str(body.title)));
      }
      if (docMatch) {
        const [, id, undo] = docMatch;
        let doc;
        if (undo && method === "POST") doc = await store.undo(id);
        else if (!undo && method === "GET") doc = await store.get(id);
        else if (!undo && method === "PUT") {
          const markdown = str((await readJson(req)).markdown);
          if (markdown === undefined) return sendJson(res, 400, { error: "markdown is required" });
          doc = await store.update(id, markdown);
        } else return sendJson(res, 405, { error: "method not allowed" });
        return doc ? sendJson(res, 200, doc) : sendJson(res, 404, { error: "not found" });
      }
      if (path.startsWith("/api/")) return sendJson(res, 404, { error: "not found" });
      return await serveStatic(res, staticDir, path);
    } catch (err) {
      if (!res.headersSent) sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export function startServer() {
  const port = Number(process.env.DEEPREAD_PORT ?? 4777);
  const agentName = resolveAgent(process.env.DEEPREAD_AGENT);
  const home = process.env.DEEPREAD_HOME ?? join(homedir(), ".deep-read");
  const app = createApp({
    store: createDocStore(join(home, "docs")),
    runAgent: createAgentRunner(agentName, process.env.DEEPREAD_MODEL),
    staticDir: fileURLToPath(new URL("../dist", import.meta.url)),
    agentName,
  });
  const host = process.env.DEEPREAD_HOST ?? "127.0.0.1";
  app.listen(port, host, () => {
    console.log(`deep-read listening on http://${host}:${port} (agent: ${agentName})`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
