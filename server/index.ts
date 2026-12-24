import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAgentRunner, resolveAgent, type RunAgent } from "./agent.ts";
import { randomUUID } from "node:crypto";
import { CHAT_ROUTE, createChatRoutes } from "./chatRoutes.ts";
import { createChatStore } from "./chatStore.ts";
import { createDocStore, toClaims, type Doc, type DocStore } from "./docStore.ts";
import { createEditService, EditError, type EditEvent, type EditService } from "./edits.ts";
import { buildPrompt, type AskRequest } from "./prompts.ts";
import { createRunRoutes, RUN_ROUTE } from "./runRoutes.ts";
import { createRunService } from "./runs.ts";
import { isLoopback, resolveSavePath } from "./saveAs.ts";
import { createStatusService, withStatusSync, type StatusEvent } from "./status.ts";
import { createStatusRoutes, STATUS_ROUTE } from "./statusRoutes.ts";
import { loadTemplate, loadTemplates, TEMPLATES_DIR } from "./templates.ts";

type Deps = {
  store: DocStore;
  runAgent: RunAgent;
  staticDir: string;
  agentName: string;
  /** Model passed to the agent CLI, empty when the CLI picks its own default. */
  modelName?: string;
  homeDir?: string;
  /** App version shown in the UI. */
  version?: string;
  /** Folder of document templates, templates/ in the repo by default. */
  templatesDir?: string;
  /** Serves the surgical edit API. On unless DEEPREAD_SURGICAL_EDITS turns it off. */
  surgicalEdits?: boolean;
  /** Receives local audit and telemetry events for edits. */
  onEditEvent?: (event: EditEvent) => void;
  /** Document status tracking. On unless DEEPREAD_DOCUMENT_STATUS turns it off. */
  documentStatus?: boolean;
  /** Writes the status into the header table. On unless DEEPREAD_STATUS_HEADER_SYNC turns it off. */
  statusHeaderSync?: boolean;
  /** Sidecar file holding the statuses. */
  statusFile?: string;
  /** Receives local audit and telemetry events for status changes. */
  onStatusEvent?: (event: StatusEvent) => void;
  /** Lets the reader start Claude Code on an approved PRD. On unless DEEPREAD_RUNS turns it off. */
  runs?: boolean;
  /** Folder for chats, runs, worktrees and repo settings, the parent of the documents folder by default. */
  dataDir?: string;
};

const MODES = ["ask", "simplify", "merge", "start", "research"] as const;
const isMode = (v: string | undefined): v is AskRequest["mode"] => MODES.some((m) => m === v);

const exists = (path: string) => access(path).then(() => true, () => false);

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

async function handleAsk(req: IncomingMessage, res: ServerResponse, runAgent: RunAgent, templatesDir: string) {
  const body = await readJson(req);
  const mode = str(body.mode);
  if (!isMode(mode)) return sendJson(res, 400, { error: "invalid mode" });
  const templateId = str(body.template);
  const template = templateId ? await loadTemplate(templateId, templatesDir) : undefined;
  if (templateId && !template) return sendJson(res, 400, { error: `unknown template: ${templateId}` });
  const web = mode === "research";
  const askReq: AskRequest = {
    mode,
    document: str(body.document),
    passage: str(body.passage),
    selection: str(body.selection),
    question: str(body.question),
    history: Array.isArray(body.history) ? (body.history as AskRequest["history"]) : [],
    template: template?.body,
  };
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" });
  try {
    await runAgent(buildPrompt(askReq), (text) => res.write(text), controller.signal, { web });
    res.end();
  } catch (err) {
    // Headers are already sent, so the error travels in-band with a marker the client recognises.
    res.end(`\n\n[deep-read error] ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function handleSaveAs(req: IncomingMessage, res: ServerResponse, store: DocStore, id: string, homeDir: string): Promise<void> {
  if (!isLoopback(req.socket.remoteAddress)) return sendJson(res, 403, { error: "Save as only works from this machine." });
  const body = await readJson(req);
  let target: string;
  try {
    target = resolveSavePath(str(body.path) ?? "", homeDir);
  } catch (err) {
    return sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
  }
  const doc = await store.get(id);
  if (!doc) return sendJson(res, 404, { error: "not found" });
  if (target !== doc.filePath && body.overwrite !== true && (await exists(target))) {
    return sendJson(res, 409, { error: "exists", path: target });
  }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, doc.markdown);
  const saved = await store.setFilePath(id, target);
  return sendJson(res, 200, saved && { ...saved, storePath: store.pathOf(id) });
}

/** Routes of the surgical edit API. Errors use the PRD error model, `{ error: { code, message, details, requestId } }`. */
async function handleEdits(req: IncomingMessage, res: ServerResponse, edits: EditService, match: RegExpMatchArray, query: URLSearchParams): Promise<void> {
  const [, docId, resource, editId, applications] = match;
  const method = req.method ?? "GET";
  const requestId = `req_${randomUUID().slice(0, 8)}`;
  try {
    const body = async () => {
      try {
        return await readJson(req);
      } catch {
        throw new EditError("VALIDATION_FAILED", "Request body is not valid JSON");
      }
    };
    if (resource === "blocks" && method === "GET" && !editId) return sendJson(res, 200, await edits.blocks(docId));
    if (resource === "versions" && method === "GET" && !editId) return sendJson(res, 200, await edits.versions(docId, query.get("limit")));
    if (resource === "edits" && method === "POST" && !editId) return sendJson(res, 200, await edits.propose(docId, await body()));
    if (resource === "edits" && method === "POST" && editId && applications) return sendJson(res, 200, await edits.apply(docId, editId));
    if (resource === "edits" && method === "DELETE" && editId && !applications) return sendJson(res, 200, edits.discard(docId, editId));
    if (resource === "reversions" && method === "POST" && !editId) return sendJson(res, 200, await edits.revert(docId, (await body()).editId));
    return sendJson(res, 405, { error: { code: "VALIDATION_FAILED", message: "method not allowed", details: [], requestId } });
  } catch (err) {
    if (!(err instanceof EditError)) throw err;
    res.writeHead(err.status, err.code === "RATE_LIMITED" ? { "content-type": "application/json", "retry-after": "5" } : { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { code: err.code, message: err.message, details: err.details.map((issue) => ({ issue })), requestId } }));
  }
}

export function createApp({
  store, runAgent, staticDir, agentName, modelName = "", homeDir = homedir(), version = "", templatesDir = TEMPLATES_DIR,
  surgicalEdits = true, onEditEvent, documentStatus = true, statusHeaderSync = true, onStatusEvent,
  statusFile = join(dirname(store.pathOf("_")), "status", "metadata.json"),
  runs = true, dataDir = dirname(dirname(store.pathOf("_"))),
}: Deps) {
  const withPath = (doc: Doc) => ({ ...doc, storePath: store.pathOf(doc.id) });
  const status = documentStatus ? createStatusService({ store, file: statusFile, headerSync: statusHeaderSync, onEvent: onStatusEvent }) : null;
  const statusRoutes = status && createStatusRoutes(status, onStatusEvent);
  // Every content write below goes through this, so the header status row never drifts.
  const docs = status ? withStatusSync(store, status) : store;
  const edits = createEditService({ store: docs, runAgent, onEvent: onEditEvent });
  const runService = runs ? createRunService({ store, status, home: dataDir, agentName, model: modelName }) : null;
  const runRoutes = runService && createRunRoutes(runService);
  const chatRoutes = createChatRoutes(store, createChatStore(join(dataDir, "chats")));
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const method = req.method ?? "GET";
    const docMatch = path.match(/^\/api\/docs\/([\w-]+)(\/undo|\/save-as)?$/);
    const editMatch = surgicalEdits ? path.match(/^\/api\/docs\/([\w-]+)\/(blocks|edits|reversions|versions)(?:\/([\w-]+)(\/applications)?)?$/) : null;
    const statusMatch = statusRoutes ? path.match(STATUS_ROUTE) : null;
    const runMatch = runRoutes ? path.match(RUN_ROUTE) : null;
    const chatMatch = path.match(CHAT_ROUTE);
    try {
      if (statusRoutes && statusMatch) return await statusRoutes(req, res, statusMatch, url.searchParams);
      if (runRoutes && runMatch) return await runRoutes(req, res, runMatch, url.searchParams);
      if (chatMatch) return await chatRoutes(req, res, chatMatch);
      if (editMatch) return await handleEdits(req, res, edits, editMatch, url.searchParams);
      if (path === "/api/health") {
        return sendJson(res, 200, {
          ok: true,
          agent: agentName,
          model: modelName,
          version,
          pid: process.pid,
        });
      }
      if (path === "/api/ask" && method === "POST") return await handleAsk(req, res, runAgent, templatesDir);
      if (path === "/api/templates" && method === "GET") {
        const templates = await loadTemplates(templatesDir);
        return sendJson(res, 200, templates.map(({ id, name, short, description }) => ({ id, name, short, description })));
      }
      if (path === "/api/docs" && method === "GET") return sendJson(res, 200, await store.list());
      if (path === "/api/docs" && method === "POST") {
        const body = await readJson(req);
        const markdown = str(body.markdown);
        if (!markdown) return sendJson(res, 400, { error: "markdown is required" });
        const doc = await store.create(markdown, str(body.title), str(body.filePath), str(body.template), str(body.repoPath));
        return sendJson(res, 201, withPath(doc));
      }
      if (docMatch) {
        const [, id, action] = docMatch;
        let doc;
        if (action === "/save-as" && method === "POST") return await handleSaveAs(req, res, store, id, homeDir);
        if (action === "/undo" && method === "POST") doc = await docs.undo(id);
        else if (!action && method === "GET") doc = await store.get(id);
        else if (!action && method === "PUT") {
          const body = await readJson(req);
          const markdown = str(body.markdown);
          if (markdown === undefined) return sendJson(res, 400, { error: "markdown is required" });
          doc = await docs.update(id, markdown, toClaims(body.claims));
        } else return sendJson(res, 405, { error: "method not allowed" });
        return doc ? sendJson(res, 200, withPath(doc)) : sendJson(res, 404, { error: "not found" });
      }
      if (path.startsWith("/api/")) return sendJson(res, 404, { error: "not found" });
      return await serveStatic(res, staticDir, path);
    } catch (err) {
      if (!res.headersSent) sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
  return Object.assign(server, {
    /** Ends every active run. To be awaited before the process exits. */
    stopRuns: async () => runService?.stopAll(),
  });
}

async function readVersion(): Promise<string> {
  try {
    const pkg: unknown = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    return typeof pkg === "object" && pkg !== null && "version" in pkg ? String(pkg.version) : "";
  } catch {
    return "";
  }
}

/** Feature switches are on unless set to 0, false or off. */
const enabled = (name: string) => !["0", "false", "off"].includes((process.env[name] ?? "").toLowerCase());

export async function startServer() {
  const port = Number(process.env.DEEPREAD_PORT ?? 4777);
  const agentName = resolveAgent(process.env.DEEPREAD_AGENT);
  const home = process.env.DEEPREAD_HOME ?? join(homedir(), ".deep-read");
  const model = process.env.DEEPREAD_MODEL;
  const app = createApp({
    store: createDocStore(join(home, "docs")),
    runAgent: createAgentRunner(agentName, model),
    staticDir: fileURLToPath(new URL("../dist", import.meta.url)),
    agentName,
    modelName: model,
    version: await readVersion(),
    surgicalEdits: enabled("DEEPREAD_SURGICAL_EDITS"),
    onEditEvent: (event) => console.log(JSON.stringify(event)),
    documentStatus: enabled("DEEPREAD_DOCUMENT_STATUS"),
    statusHeaderSync: enabled("DEEPREAD_STATUS_HEADER_SYNC"),
    statusFile: join(home, "metadata.json"),
    onStatusEvent: (event) => console.log(JSON.stringify(event)),
    runs: enabled("DEEPREAD_RUNS"),
    dataDir: home,
  });
  // Agents run in their own process groups, so they would outlive a server that just exits.
  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) {
    process.on(signal, () => {
      if (stopping) return;
      stopping = true;
      app.close();
      void app.stopRuns().finally(() => process.exit(0));
    });
  }
  const host = process.env.DEEPREAD_HOST ?? "127.0.0.1";
  app.listen(port, host, () => {
    console.log(`deep-read listening on http://${host}:${port} (agent: ${agentName})`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
