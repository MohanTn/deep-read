// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { buildAgentCommand, createStreamJsonParser, resolveAgent, type RunAgent } from "./agent.ts";
import { createDocStore, titleFrom } from "./docStore.ts";
import { createApp } from "./index.ts";
import { buildPrompt } from "./prompts.ts";

describe("prompts", () => {
  it("includes document, passage, selection, history and question for ask", () => {
    const p = buildPrompt({
      mode: "ask",
      document: "DOC",
      passage: "PASSAGE",
      selection: "SEL",
      question: "Why?",
      history: [{ question: "Q1", answer: "A1" }],
    });
    for (const s of ["DOC", "PASSAGE", "SEL", "Why?", "Q: Q1\nA: A1"]) expect(p).toContain(s);
  });
  it("asks for replacement-only output on merge", () => {
    expect(buildPrompt({ mode: "merge", passage: "P" })).toContain("Output ONLY the replacement markdown");
  });
  it("uses a built-in question for simplify", () => {
    expect(buildPrompt({ mode: "simplify", question: "ignored" })).toContain("simpler words");
  });
});

describe("agent", () => {
  it("defaults to claude and sends the prompt via stdin", () => {
    expect(resolveAgent(undefined)).toBe("claude");
    const cmd = buildAgentCommand("claude", "hello");
    expect(cmd.cmd).toBe("claude");
    expect(cmd.args).toContain("-p");
    expect(cmd.stdin).toBe("hello");
  });
  it("extracts streamed text deltas from claude stream-json, split across chunks", () => {
    const out: string[] = [];
    const parser = createStreamJsonParser((t) => out.push(t));
    const delta = (text: string) =>
      JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } });
    const stream = `{"type":"system"}\n${delta("Hel")}\n${delta("lo")}\n{"type":"result","result":"Hello"}\n`;
    parser.push(stream.slice(0, 50));
    parser.push(stream.slice(50));
    parser.end();
    expect(out).toEqual(["Hel", "lo"]);
  });

  it("falls back to the final result when no deltas arrive", () => {
    const out: string[] = [];
    const parser = createStreamJsonParser((t) => out.push(t));
    parser.push('{"type":"result","result":"Whole answer"}');
    parser.end();
    expect(out).toEqual(["Whole answer"]);
  });

  it("passes the prompt as an argument for pi and copilot", () => {
    expect(buildAgentCommand("pi", "hi", "m").args).toEqual(["-p", "--no-tools", "--no-session", "--model", "m", "hi"]);
    expect(buildAgentCommand("copilot", "hi").args.slice(0, 2)).toEqual(["-p", "hi"]);
  });
});

describe("doc store and http api", () => {
  let dir: string;
  let base: string;
  let close: () => void;
  let lastPrompt = "";

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "deep-read-"));
    const runAgent: RunAgent = async (prompt, onChunk) => {
      lastPrompt = prompt;
      onChunk("Hello ");
      onChunk("world");
    };
    const app = createApp({ store: createDocStore(dir), runAgent, staticDir: join(dir, "nope"), agentName: "fake" });
    await new Promise<void>((r) => app.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    close = () => app.close();
  });

  afterAll(async () => {
    close();
    await rm(dir, { recursive: true, force: true });
  });

  it("derives a title from the first heading", () => {
    expect(titleFrom("intro\n\n## Real Title\n")).toBe("Real Title");
  });

  it("creates, updates, undoes and lists documents", async () => {
    const post = (path: string, body?: unknown, method = "POST") =>
      fetch(base + path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const created = await (await post("/api/docs", { markdown: "# T\n\nv1" })).json();
    expect(created.title).toBe("T");

    const updated = await (await post(`/api/docs/${created.id}`, { markdown: "# T\n\nv2" }, "PUT")).json();
    expect(updated.versions).toHaveLength(1);

    const undone = await (await post(`/api/docs/${created.id}/undo`)).json();
    expect(undone.markdown).toBe("# T\n\nv1");
    expect(undone.versions).toHaveLength(0);

    const list = await (await fetch(`${base}/api/docs`)).json();
    expect(list.map((d: { id: string }) => d.id)).toContain(created.id);
    expect((await fetch(`${base}/api/docs/missing`)).status).toBe(404);
  });

  it("streams the agent answer for /api/ask", async () => {
    const res = await fetch(`${base}/api/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ask", document: "D", selection: "S", question: "Q" }),
    });
    expect(await res.text()).toBe("Hello world");
    expect(lastPrompt).toContain("<selected_text>\nS\n</selected_text>");
  });

  it("rejects an unknown mode", async () => {
    const res = await fetch(`${base}/api/ask`, { method: "POST", body: JSON.stringify({ mode: "nope" }) });
    expect(res.status).toBe(400);
  });

  it("explains how to build when the UI is missing", async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(503);
  });
});
