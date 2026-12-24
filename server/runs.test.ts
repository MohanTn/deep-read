// @vitest-environment node
import { execFileSync } from "node:child_process";
import { access, chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { buildRunCommand, createRunParser } from "./agent.ts";
import { createDocStore, type Doc } from "./docStore.ts";
import { createApp } from "./index.ts";
import { implementPrompt } from "./prompts.ts";
import type { Run, RunLine, RunSetup } from "./runs.ts";
import { isLocalRequest } from "./saveAs.ts";
import { ticketsOf } from "./tickets.ts";

const prd = (status = "Approved", plan = "| Ticket | User can now |\n|---|---|\n| T1 Start | Start |\n| **T2** Watch and stop | Watch |\n") =>
  `# Feature\n\n| Field | Value |\n|---|---|\n| Document type | Technical PRD |\n| Status | ${status} |\n\n## 1. Full algorithm\n\n\`\`\`md\n## 3. Ticket plan\n| Ticket |\n|---|\n| T9 Fake |\n\`\`\`\n\n## 3. Ticket plan\n\n${plan}\n**Not included:** x\n\n## 4. Tickets\n\n| Ticket |\n|---|\n| T8 Other |\n`;

/** Stands in for Claude Code: records how it was called, edits a file and answers in stream-json. */
const FAKE_CLAUDE = `#!/usr/bin/env node
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const args = process.argv.slice(2);
const prompt = fs.readFileSync(0, "utf8");
fs.appendFileSync(process.env.FAKE_CALLS, JSON.stringify({ args, prompt, cwd: process.cwd(), pid: process.pid }) + "\\n");
const say = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
const mode = process.env.FAKE_MODE;
if (mode === "lost") { console.error("No conversation found with session ID: x"); process.exit(1); }
if (mode === "crash") { console.error("error: unknown option"); process.exit(1); }
fs.appendFileSync("built.txt", "x");
say({ type: "system", subtype: "init" });
say({ type: "assistant", message: { content: [{ type: "tool_use", name: "Edit", input: { file_path: process.cwd() + "/built.txt" } }] } });
if (mode === "hang") {
  process.on("SIGTERM", () => {});
  const child = spawn("sleep", ["60"], { stdio: "ignore" });
  fs.appendFileSync(process.env.FAKE_CALLS, JSON.stringify({ childPid: child.pid }) + "\\n");
  setInterval(() => {}, 1000);
} else {
  say({ type: "assistant", message: { content: [{ type: "text", text: "Built it." }] } });
  say({ type: "result", subtype: "success", is_error: mode === "error", result: "Built it. Tests were not run." });
}
`;

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("ticket plan", () => {
  it("reads id and name from the real plan only", () => {
    expect(ticketsOf(prd())).toEqual([{ id: "T1", name: "Start" }, { id: "T2", name: "Watch and stop" }]);
    expect(ticketsOf("# Old PRD\n\n## 1. Problem\n\ntext\n")).toEqual([]);
  });

  it("reads the Repo column when there is one", () => {
    const plan = "| Ticket | Repo | User can now |\n|---|---|---|\n| T1 API | `orders-service` | a \\| b |\n| T2 UI | web-client | c |\n";
    expect(ticketsOf(prd("Approved", plan)).map((t) => t.repo)).toEqual(["orders-service", "web-client"]);
  });
});

describe("run agent", () => {
  it("builds the command with one rule per allowed command", () => {
    const base = { sessionId: "s", resume: false, runDir: "/r", commands: [] };
    const { cmd, args } = buildRunCommand(base);
    expect(cmd).toBe("claude");
    expect(args.join(" ")).toBe("-p --output-format stream-json --verbose --session-id s --add-dir /r --permission-mode acceptEdits --permission-prompts none");
    const resumed = buildRunCommand({ ...base, resume: true, commands: ["npm ci", "npm test"], model: "opus" }).args;
    expect(resumed).not.toContain("--session-id");
    expect(resumed.slice(-5)).toEqual(["--model", "opus", "--allowedTools", "Bash(npm ci)", "Bash(npm test)"]);
  });

  it("turns events into lines and keeps the result", () => {
    const lines: string[] = [];
    const parser = createRunParser("/w", (kind, text) => lines.push(`${kind}: ${text}`));
    const block = (content: unknown) => `${JSON.stringify({ type: "assistant", message: { content: [content] } })}\n`;
    const out =
      block({ type: "tool_use", name: "Edit", input: { file_path: "/w/server/index.ts" } }) +
      block({ type: "tool_use", name: "Bash", input: { command: "npm test\nmore", description: "d" } }) +
      block({ type: "tool_use", name: "Read", input: { file_path: "/other/a.md" } }) +
      block({ type: "text", text: " Hi " }) +
      "not json\n" +
      JSON.stringify({ type: "result", is_error: true, errors: ["bad"] });
    parser.push(out.slice(0, 40));
    parser.push(out.slice(40));
    parser.end();
    expect(lines).toEqual(["tool: Edit server/index.ts", "tool: Bash npm test", "tool: Read /other/a.md", "text: Hi"]);
    expect(parser.result()).toEqual({ text: "bad", isError: true });
  });

  it("scopes the prompt to the ticket and the repo", () => {
    const whole = implementPrompt({ prdFile: "/r/prd.md", commands: [], multiRepo: false });
    expect(whole).toContain("Read /r/prd.md.");
    expect(whole).toContain("tests were not run");
    expect(whole).not.toContain("only ticket");
    const one = implementPrompt({ prdFile: "/r/prd.md", commands: ["npm test"], ticket: "T2 Watch", multiRepo: true });
    for (const s of ["Implement only ticket T2 Watch.", "Change only this repo.", "- npm test"]) expect(one).toContain(s);
  });
});

describe("local requests", () => {
  const req = (headers: Record<string, string>, method = "GET", remoteAddress = "127.0.0.1") => isLocalRequest({ headers, method, socket: { remoteAddress } });
  it("needs a loopback client, local names and JSON", () => {
    expect(req({ host: "localhost:4777" })).toBe(true);
    expect(req({ host: "[::1]:4777", origin: "http://127.0.0.1:5173" })).toBe(true);
    expect(req({ host: "localhost" }, "GET", "192.168.1.5")).toBe(false);
    expect(req({ host: "evil.example" })).toBe(false);
    expect(req({})).toBe(false);
    for (const origin of ["https://evil.example", "null", "http://localhost.evil.example"]) expect(req({ host: "localhost", origin })).toBe(false);
    expect(req({ host: "localhost" }, "POST")).toBe(false);
    expect(req({ host: "localhost", "content-type": "text/plain" }, "POST")).toBe(false);
    expect(req({ host: "localhost", "content-type": "application/json; charset=utf-8" }, "POST")).toBe(true);
  });
});

describe("runs API", () => {
  let dir: string;
  let repo: string;
  let base: string;
  let port: number;
  let app: ReturnType<typeof createApp>;
  let store: ReturnType<typeof createDocStore>;
  const path = process.env.PATH;

  const gitIn = (cwd: string, ...args: string[]) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  async function makeRepo(name: string) {
    const root = join(dir, "repos", name);
    await mkdir(join(root, "sub"), { recursive: true });
    gitIn(root, "init", "-q");
    await writeFile(join(root, "a.txt"), "a");
    gitIn(root, "add", ".");
    gitIn(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "init");
    return root;
  }

  async function start(options: { runs?: boolean; agentName?: string; documentStatus?: boolean } = {}) {
    app = createApp({ store, runAgent: async () => {}, staticDir: dir, agentName: "claude", dataDir: join(dir, "home"), ...options });
    await new Promise<void>((done) => app.listen(0, "127.0.0.1", done));
    port = (app.address() as AddressInfo).port;
    base = `http://127.0.0.1:${port}`;
  }

  beforeEach(async () => {
    dir = await realpath(await mkdtemp(join(tmpdir(), "deep-read-runs-")));
    await mkdir(join(dir, "bin"));
    await writeFile(join(dir, "bin", "claude"), FAKE_CLAUDE);
    await chmod(join(dir, "bin", "claude"), 0o755);
    process.env.PATH = `${join(dir, "bin")}:${path}`;
    process.env.FAKE_CALLS = join(dir, "calls.jsonl");
    process.env.FAKE_MODE = "";
    store = createDocStore(join(dir, "home", "docs"));
    repo = await makeRepo("orders");
    await start();
  });
  afterEach(async () => {
    await app.stopRuns();
    app.close();
    process.env.PATH = path;
    delete process.env.FAKE_CALLS;
    delete process.env.FAKE_MODE;
    await rm(dir, { recursive: true, force: true });
  });

  type Overview = { setup: RunSetup; runs: Run[] };
  const call = async (method: string, url: string, body?: unknown) => {
    const res = await fetch(`${base}/api/v1${url}`, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { code: res.status, body: await res.json() };
  };
  const overview = async (id: string) => (await call("GET", `/documents/${id}/runs`)).body as Overview;
  const startRun = (doc: Doc, input: Record<string, unknown> = {}) =>
    call("POST", `/documents/${doc.id}/runs`, { repoPath: repo, updatedAt: doc.updatedAt, ...input });
  const calls = async () => {
    const text = await readFile(join(dir, "calls.jsonl"), "utf8").catch(() => "");
    return text.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { args: string[]; prompt: string; cwd: string; pid: number; childPid?: number });
  };
  const ended = (docId: string) => vi.waitFor(async () => {
    const [run] = (await overview(docId)).runs;
    expect(run.state).not.toBe("running");
    return run;
  }, 8000);
  const working = (id: string) => vi.waitFor(async () => {
    const { lines } = (await call("GET", `/runs/${id}/lines?after=0`)).body as { lines: RunLine[] };
    expect(lines.length).toBeGreaterThan(0);
    return lines;
  }, 8000);
  const newPrd = (markdown = prd(), template = "prd", repoPath?: string) => store.create(markdown, undefined, undefined, template, repoPath);

  it("implements an approved PRD in a worktree and leaves the checkout alone", async () => {
    await writeFile(join(repo, "a.txt"), "uncommitted");
    const doc = await newPrd();
    const started = await startRun(doc);
    expect(started.code).toBe(202);
    const run = await ended(doc.id);
    expect(run).toMatchObject({ state: "finished", message: "Built it. Tests were not run.", branch: `deep-read/${doc.id}`, changedFiles: ["built.txt"], commands: [] });
    expect(run.ticket).toBeUndefined();
    expect(await readFile(join(run.worktree, "a.txt"), "utf8")).toBe("a");
    expect(await readFile(join(repo, "a.txt"), "utf8")).toBe("uncommitted");
    expect(gitIn(repo, "status", "--porcelain").trim()).toBe("M a.txt");
    const [first] = await calls();
    expect(first.cwd).toBe(run.worktree);
    expect(await readFile(join(dir, "home", "runs", run.id, "prd.md"), "utf8")).toBe(doc.markdown);
    expect(first.prompt).toContain(join(dir, "home", "runs", run.id, "prd.md"));
    expect((await store.get(doc.id))?.repoPath).toBe(repo);

    // A second run builds on the first one.
    expect((await startRun(doc)).code).toBe(202);
    const second = await ended(doc.id);
    expect(second.id).not.toBe(run.id);
    expect(second.worktree).toBe(run.worktree);
    expect(await readFile(join(run.worktree, "built.txt"), "utf8")).toBe("xx");
  });

  it("creates the worktree again after its folder was deleted", async () => {
    const doc = await newPrd();
    await startRun(doc);
    const { worktree } = await ended(doc.id);
    await rm(worktree, { recursive: true });
    expect((await startRun(doc)).code).toBe(202);
    expect((await ended(doc.id)).changedFiles).toEqual(["built.txt"]);
  });

  it("refuses anything but an unchanged, approved PRD and a git root", async () => {
    const approved = await newPrd();
    const draft = await newPrd(prd("Draft"));
    const manual = await newPrd(prd(), "manual");
    const empty = join(dir, "repos", "empty");
    await mkdir(empty);
    gitIn(empty, "init", "-q");
    const code = async (result: ReturnType<typeof startRun>) => {
      const { code, body } = await result;
      return [code, body.error.code];
    };
    expect(await code(startRun(draft))).toEqual([409, "NOT_APPROVED"]);
    expect(await code(startRun(manual))).toEqual([409, "NOT_APPROVED"]);
    expect(await code(startRun({ ...approved, id: "missing" }))).toEqual([404, "NOT_FOUND"]);
    expect(await code(startRun(approved, { updatedAt: "2020-01-01T00:00:00Z", ticket: "T7" }))).toEqual([409, "DOCUMENT_CHANGED"]);
    for (const repoPath of [join(repo, "sub"), dir, empty, "orders", undefined]) expect(await code(startRun(approved, { repoPath }))).toEqual([400, "REPO_INVALID"]);
    expect(await code(startRun(approved, { ticket: "T7" }))).toEqual([400, "TICKET_UNKNOWN"]);
    for (const commands of [["a,b"], ["a\nb"], ["echo (x)"], [""], ["x".repeat(201)], Array(21).fill("ls"), "ls"]) {
      expect(await code(startRun(approved, { commands }))).toEqual([400, "COMMAND_INVALID"]);
    }
    expect(await calls()).toEqual([]);
    expect(await access(join(dir, "home", "worktrees")).catch(() => "none")).toBe("none");
    expect((await overview(draft.id)).setup).toMatchObject({ canStart: false, reason: expect.stringContaining("Approved") });
    expect((await overview(approved.id)).setup).toMatchObject({ canStart: true, tickets: [{ id: "T1" }, { id: "T2" }] });
  });

  it("refuses requests from other sites", async () => {
    const doc = await newPrd();
    const send = (headers: Record<string, string>) =>
      new Promise<number | undefined>((done) => {
        const req = request({ port, host: "127.0.0.1", path: `/api/v1/documents/${doc.id}/runs`, method: "POST", headers }, (res) => {
          res.resume();
          done(res.statusCode);
        });
        req.end(JSON.stringify({ repoPath: repo, updatedAt: doc.updatedAt }));
      });
    expect(await send({ "content-type": "application/json", origin: "https://evil.example" })).toBe(403);
    expect(await send({ "content-type": "application/json", host: "evil.example" })).toBe(403);
    expect(await send({ "content-type": "text/plain" })).toBe(403);
    expect(await calls()).toEqual([]);
  });

  it("only runs with the claude agent, and only when turned on", async () => {
    const doc = await newPrd();
    app.close();
    await start({ agentName: "pi" });
    expect((await startRun(doc)).body.error.code).toBe("AGENT_UNSUPPORTED");
    app.close();
    await start({ documentStatus: false });
    expect((await startRun(doc)).body.error.code).toBe("NOT_APPROVED");
    app.close();
    await start({ runs: false });
    expect((await call("GET", `/documents/${doc.id}/runs`)).code).toBe(404);
    expect((await call("POST", "/runs/x/stop", {})).code).toBe(404);
  });

  it("logs each step and stops the whole process group", async () => {
    process.env.FAKE_MODE = "hang";
    const doc = await newPrd();
    const { body: run } = await startRun(doc);
    expect(await working(run.id)).toMatchObject([{ n: 1, kind: "tool", text: "Edit built.txt" }]);
    expect((await call("GET", `/runs/${run.id}/lines?after=1`)).body).toEqual({ state: "running", lines: [] });
    expect((await startRun(doc)).body.error.code).toBe("RUN_ACTIVE");
    expect((await call("POST", `/runs/${run.id}/replies`, { message: "hi" })).body.error.code).toBe("RUN_ACTIVE");
    expect((await overview(doc.id)).setup.canStart).toBe(false);
    const pids = await vi.waitFor(async () => {
      const [agent, child] = await calls();
      expect(child.childPid).toBeTypeOf("number");
      return [agent.pid, child.childPid!];
    });
    const stopped = await call("POST", `/runs/${run.id}/stop`, {});
    // The fake agent ignores SIGTERM, so this also covers the kill after the grace period.
    expect(stopped.body).toMatchObject({ state: "stopped", changedFiles: ["built.txt"] });
    await vi.waitFor(() => expect(pids.filter(alive)).toEqual([]));
    expect(await readFile(join(run.worktree, "built.txt"), "utf8")).toBe("x");
    expect((await call("POST", `/runs/${run.id}/stop`, {})).body.error.code).toBe("RUN_NOT_ACTIVE");
    expect((await call("GET", "/runs/none/lines")).code).toBe(404);
  }, 15_000);

  it("ends one of two starts sent at the same time", async () => {
    process.env.FAKE_MODE = "hang";
    const doc = await newPrd();
    const codes = (await Promise.all([startRun(doc), startRun(doc)])).map((r) => r.code);
    expect(codes.sort()).toEqual([202, 409]);
  }, 15_000);

  it("marks a run left by a killed server as interrupted, and reads older runs", async () => {
    const doc = await newPrd();
    await startRun(doc);
    const { commands: _c, changedFiles: _f, ...old } = await ended(doc.id);
    const file = (id: string) => join(dir, "home", "runs", id, "run.json");
    await writeFile(file(old.id), JSON.stringify({ ...old, state: "running", endedAt: undefined }));
    await mkdir(join(dir, "home", "runs", "older"));
    await writeFile(file("older"), JSON.stringify({ ...old, id: "older", state: "failed", startedAt: "2020-01-01T00:00:00Z" }));
    app.close();
    await start();
    const { runs, setup } = await overview(doc.id);
    expect(runs[0]).toMatchObject({ id: old.id, state: "interrupted", changedFiles: ["built.txt"] });
    expect(runs[1]).toMatchObject({ id: "older", state: "failed", commands: [], changedFiles: [] });
    expect(setup.canStart).toBe(true);
  });

  it("reports why a run failed", async () => {
    const doc = await newPrd();
    process.env.FAKE_MODE = "crash";
    await startRun(doc);
    expect(await ended(doc.id)).toMatchObject({ state: "failed", message: "error: unknown option" });
    process.env.FAKE_MODE = "error";
    await startRun(doc);
    expect((await ended(doc.id)).state).toBe("failed");
    // Only git is left on the path.
    await rm(join(dir, "bin", "claude"));
    process.env.PATH = join(dir, "bin");
    await writeFile(join(dir, "bin", "git"), `#!/bin/sh\nPATH='${path}' exec git "$@"\n`);
    await chmod(join(dir, "bin", "git"), 0o755);
    await startRun(doc);
    const failed = await ended(doc.id);
    expect(failed.state).toBe("failed");
    expect(failed.message).toContain("could not be started");
  });

  it("passes the allowed commands on and remembers them per repo", async () => {
    const doc = await newPrd();
    const { body } = await startRun(doc, { commands: [" npm ci ", "npm test"] });
    expect(body.commands).toEqual(["npm ci", "npm test"]);
    await ended(doc.id);
    expect((await calls())[0].args.slice(-3)).toEqual(["--allowedTools", "Bash(npm ci)", "Bash(npm test)"]);
    const other = await newPrd(prd(), "prd", repo);
    expect((await overview(other.id)).setup).toMatchObject({ repoPath: repo, commands: ["npm ci", "npm test"] });
  });

  it("runs one ticket and continues it with a reply", async () => {
    const doc = await newPrd();
    const { body: started } = await startRun(doc, { ticket: "T2" });
    expect(started.ticket).toBe("T2");
    await ended(doc.id);
    expect((await calls())[0].prompt).toContain("Implement only ticket T2 Watch and stop.");
    for (const message of ["", "  ", "x".repeat(10_001), 5]) expect((await call("POST", `/runs/${started.id}/replies`, { message })).code).toBe(400);
    const reply = await call("POST", `/runs/${started.id}/replies`, { message: "Use option B" });
    expect(reply.code).toBe(202);
    expect(await ended(doc.id)).toMatchObject({ id: started.id, state: "finished" });
    const second = (await calls())[1];
    expect(second.prompt).toBe("Use option B");
    expect(second.args.join(" ")).toContain(`--resume ${started.sessionId}`);
    const { lines } = (await call("GET", `/runs/${started.id}/lines`)).body as { lines: RunLine[] };
    expect(lines.map((l) => l.n)).toEqual([1, 2, 3, 4, 5]);
    expect(lines[2].text).toBe("You: Use option B");
    process.env.FAKE_MODE = "lost";
    await call("POST", `/runs/${started.id}/replies`, { message: "again" });
    expect(await ended(doc.id)).toMatchObject({ state: "failed", message: expect.stringContaining("no longer on disk") });
  });

  it("runs each ticket of a multi-repo PRD in the repo it names", async () => {
    const client = await makeRepo("web-client");
    const plan = "| Ticket | Repo | User can now |\n|---|---|---|\n| T1 API | orders | a |\n| T2 UI | web-client | b |\n| T3 App | mobile | c |\n| T4 Odd | ../orders | d |\n";
    const doc = await newPrd(prd("Approved", plan), "prd-multi-repo", repo);
    const { tickets } = (await overview(doc.id)).setup;
    expect(tickets.map((t) => t.repoPath && basename(t.repoPath))).toEqual(["orders", "web-client", undefined, undefined]);
    expect((await startRun(doc)).body.error.code).toBe("TICKET_REQUIRED");
    await startRun(doc, { ticket: "T1" });
    const first = await ended(doc.id);
    await startRun(doc, { ticket: "T2", repoPath: client, commands: ["npm test"] });
    const second = await ended(doc.id);
    expect(second.repoPath).toBe(client);
    expect(second.worktree).not.toBe(first.worktree);
    expect((await calls())[1].prompt).toContain("Change only this repo.");
    // A path the user corrected is kept for the repo's next ticket, and the document's own path stays.
    await startRun(doc, { ticket: "T3", repoPath: client });
    await ended(doc.id);
    const after = (await overview(doc.id)).setup;
    expect(after.tickets[1]).toMatchObject({ repoPath: client, commands: ["npm test"] });
    expect(after.tickets[2].repoPath).toBe(client);
    expect(await store.get(doc.id)).toMatchObject({ repoPath: repo, repoPaths: { orders: repo, "web-client": client, mobile: client } });
  });
});
