// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { buildAgentCommand, createStreamJsonParser, resolveAgent, type RunAgent } from "./agent.ts";
import { createDocStore, titleFrom } from "./docStore.ts";
import { createApp } from "./index.ts";
import { buildPrompt } from "./prompts.ts";
import { isLoopback, resolveSavePath } from "./saveAs.ts";
import { checkDocument, loadTemplate, loadTemplates, parseTemplate, sectionsOf } from "./templates.ts";
import { readFile, writeFile } from "node:fs/promises";

describe("templates", () => {
  const tpl = parseTemplate("demo", "---\nname: Demo\ndescription: A demo: with colon\n---\n# {{Title}}\n\n## 1. Intro\n\n<!-- say hi -->\n\n## 2. Details\n");
  const filled = "# Real\n\n## 1. Intro\n\nHi.\n\n## 2. Details\n\nMore.\n";

  it("parses front matter and strips it from the body", () => {
    expect(tpl).toMatchObject({ id: "demo", name: "Demo", description: "A demo: with colon" });
    expect(tpl.body.startsWith("# {{Title}}")).toBe(true);
  });

  it("accepts a filled document and the References section research appends", () => {
    expect(checkDocument(filled, tpl)).toEqual([]);
    expect(checkDocument(`${filled}\n## References\n\n1. x\n`, tpl)).toEqual([]);
  });

  it("reports missing, extra and reordered sections", () => {
    const problems = checkDocument("# R\n\n## 2. Details\n\n## 1. Intro\n\n## Bonus\n", tpl);
    expect(problems).toContain("Section not in the template: ## Bonus");
    expect(problems.some((p) => p.startsWith("Sections are out of order"))).toBe(true);
    expect(checkDocument("# R\n\n## 1. Intro\n", tpl)).toEqual(["Missing section: ## 2. Details"]);
  });

  it("reports leftover placeholders and guidance, but not inside code", () => {
    const problems = checkDocument("# {{Title}}\n\n## 1. Intro\n\n<!-- say hi -->\n\n## 2. Details\n", tpl);
    expect(problems).toEqual(["Unfilled placeholders: {{Title}}", "Template guidance comments remain. Delete every <!-- ... --> comment."]);
    const code = filled.replace("More.", "Use `{{ .Values }}`.\n\n```yaml\n## not a section\nname: {{ .Name }}\n```");
    expect(checkDocument(code, tpl)).toEqual([]);
  });

  it("ships the five built-in templates, each with numbered sections", async () => {
    const all = await loadTemplates();
    expect(all.map((t) => t.id)).toEqual(["explainer", "system-design", "prd", "prd-multi-repo", "manual"]);
    for (const t of all) {
      expect(t.description).not.toBe("");
      expect(sectionsOf(t.body).length).toBeGreaterThan(5);
      // Every template carries the version history first, then its numbered sections.
      const [history, ...numbered] = sectionsOf(t.body);
      expect(history).toBe("Versions");
      expect(numbered.every((s, i) => s.startsWith(`${i + 1}. `))).toBe(true);
      expect(t.body).toContain("| Version | Date | Change | Scope | Bump |");
    }
  });

  it("splits the build templates into tickets with entity, endpoint and logic diffs", async () => {
    for (const id of ["prd", "system-design"]) {
      const { body } = (await loadTemplate(id))!;
      const sections = sectionsOf(body).map((s) => s.replace(/^\d+\. /, ""));
      expect(sections).toEqual(expect.arrayContaining(["Shared contract", "Ticket plan", "Tickets"]));
      for (const part of ["Entity", "Endpoint", "Logic"]) expect(body).toMatch(new RegExp(`\\*\\*${part}\\*\\*\\n\\n\`\`\`diff\\n`));
      const [entity, endpoint] = [...body.matchAll(/```diff\n([\s\S]*?)```/g)].map((m) => m[1]);
      for (const diff of [entity, endpoint]) {
        expect(diff).toMatch(/^\+ +status:/m);
        expect(diff).toMatch(/^- +is\w+: boolean/m);
      }
    }
  });

  it("gives the multi-repo PRD one contract and one repo per ticket", async () => {
    const { body } = (await loadTemplate("prd-multi-repo"))!;
    const sections = sectionsOf(body).map((s) => s.replace(/^\d+\. /, ""));
    expect(sections).toEqual(["Versions", "Full algorithm", "Repositories", "Shared contract", "Ticket plan", "Tickets", "Decisions and open questions"]);
    expect(body).toContain("| Ticket | Repo | User can now | Extends | Touches | Release |");
    expect(body.match(/^ {2}subgraph /gm)).toHaveLength(2);
    const [provider, consumer] = body.split(/^### T\d /m).slice(1);
    expect(provider).toContain("**Endpoint**");
    expect(consumer).not.toContain("**Endpoint**");
    expect(consumer).toContain("**Status handling**");
  });

  it("builds a start prompt that fills the template exactly", () => {
    const p = buildPrompt({ mode: "start", question: "Orders API", template: "## 1. Intro\n" });
    for (const s of ["<template>\n## 1. Intro\n", "<topic>\nOrders API\n</topic>", "same order", "delete it", "State each fact once", "`-` for each removed one"]) expect(p).toContain(s);
    expect(buildPrompt({ mode: "start", question: "Raft" })).not.toContain("<template>");
  });
});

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
  it("asks about the whole document when there is no selection", () => {
    const p = buildPrompt({ mode: "ask", document: "DOC", question: "Gaps?" });
    expect(p).toContain("about the whole document");
    expect(p).toContain("<document>\nDOC\n</document>");
    expect(p).not.toContain("<selected_text>");
  });
  it("revises the whole document on merge without a passage", () => {
    const p = buildPrompt({ mode: "merge", document: "DOC", history: [{ question: "Q1", answer: "A1" }] });
    for (const s of ["Revise the document", "Output ONLY the full revised markdown document", "Q: Q1\nA: A1"]) expect(p).toContain(s);
  });
  it("uses a built-in question for simplify", () => {
    expect(buildPrompt({ mode: "simplify", question: "ignored" })).toContain("simpler words");
  });
  it("asks research for web checks, numbered citations, sources, claim verdicts and tagged output", () => {
    const p = buildPrompt({ mode: "research", document: "ORIGINAL" });
    for (const s of ["ORIGINAL", "web search", "[[n]](URL)", "<document>", "<sources>", "<claims>", "contradicted", "<changes>"]) {
      expect(p).toContain(s);
    }
    expect(p).toContain("Check the whole document.");
    expect(p).not.toContain("<passage>");
  });
  it("scopes research to a passage when one is given", () => {
    const p = buildPrompt({ mode: "research", document: "FULL DOC", passage: "ONLY THIS" });
    expect(p).toContain("Check ONLY the passage");
    expect(p).toContain("<passage>\nONLY THIS\n</passage>");
    expect(p).toContain("FULL DOC");
  });
});

describe("save as paths", () => {
  it("expands ~, keeps absolute paths and requires a markdown file", () => {
    expect(resolveSavePath("~/notes/a.md", "/home/u")).toBe("/home/u/notes/a.md");
    expect(resolveSavePath(" /tmp/x/../b.markdown ", "/home/u")).toBe("/tmp/b.markdown");
    expect(() => resolveSavePath("notes/a.md", "/home/u")).toThrow(/absolute/);
    expect(() => resolveSavePath("/tmp/a.txt", "/home/u")).toThrow(/\.md/);
    expect(() => resolveSavePath("", "/home/u")).toThrow();
  });
  it("only treats loopback addresses as local", () => {
    expect(isLoopback("127.0.0.1")).toBe(true);
    expect(isLoopback("::ffff:127.0.0.1")).toBe(true);
    expect(isLoopback("192.168.1.5")).toBe(false);
    expect(isLoopback(undefined)).toBe(false);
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

  it("allows only web tools for claude research", () => {
    const plain = buildAgentCommand("claude", "x").args;
    expect(plain[plain.indexOf("--tools") + 1]).toBe("");
    const web = buildAgentCommand("claude", "x", undefined, { web: true }).args;
    expect(web[web.indexOf("--tools") + 1]).toBe("WebSearch,WebFetch");
    expect(web[web.indexOf("--allowedTools") + 1]).toBe("WebSearch,WebFetch");
  });

  it("enables research for every agent", () => {
    expect(buildAgentCommand("pi", "x", undefined, { web: true }).args).not.toContain("--no-tools");
    const copilot = buildAgentCommand("copilot", "x", undefined, { web: true }).args;
    expect(copilot[copilot.indexOf("--allow-tool") + 1]).toBe("web_fetch");
    expect(copilot).toContain("--allow-all-urls");
    expect(buildAgentCommand("copilot", "x").args).not.toContain("--allow-tool");
  });

  it("separates the text of consecutive assistant turns", () => {
    const out: string[] = [];
    const parser = createStreamJsonParser((t) => out.push(t));
    const delta = (text: string) =>
      JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } });
    const start = JSON.stringify({ type: "stream_event", event: { type: "message_start" } });
    parser.push(`${start}\n${delta("Checking A")}\n${start}\n${delta("Done")}\n`);
    expect(out.join("")).toBe("Checking A\n\nDone");
  });
});

describe("doc store and http api", () => {
  let dir: string;
  let base: string;
  let close: () => void;
  let lastPrompt = "";
  let lastWeb: boolean | undefined;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "deep-read-"));
    const runAgent: RunAgent = async (prompt, onChunk, _signal, options) => {
      lastPrompt = prompt;
      lastWeb = options?.web;
      onChunk("Hello ");
      onChunk("world");
    };
    const app = createApp({
      store: createDocStore(join(dir, "docs")),
      runAgent,
      staticDir: join(dir, "nope"),
      agentName: "claude",
      modelName: "opus",
      homeDir: dir,
      version: "1.2.0",
    });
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

  it("stores valid research claims with a save and drops malformed ones", async () => {
    const json = { "content-type": "application/json" };
    const created = await (await fetch(`${base}/api/docs`, { method: "POST", headers: json, body: JSON.stringify({ markdown: "# C\n\nx" }) })).json();
    const claims = [
      { text: "x", verdict: "supported", url: "https://a.example", quote: "q" },
      { text: "y", verdict: "maybe" },
      { verdict: "supported" },
    ];
    const saved = await (
      await fetch(`${base}/api/docs/${created.id}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: "# C\n\nx!", claims }) })
    ).json();
    expect(saved.claims).toEqual([{ text: "x", verdict: "supported", url: "https://a.example", quote: "q" }]);
    const plain = await (
      await fetch(`${base}/api/docs/${created.id}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: "# C\n\nx!!" }) })
    ).json();
    expect(plain.claims).toHaveLength(1);
  });

  it("reports agent and model on health", async () => {
    const health = await (await fetch(`${base}/api/health`)).json();
    expect(health).toMatchObject({ ok: true, agent: "claude", model: "opus", version: "1.2.0" });
  });

  it("runs research mode with web tools enabled", async () => {
    const res = await fetch(`${base}/api/ask`, { method: "POST", body: JSON.stringify({ mode: "research", document: "DOC" }) });
    expect(await res.text()).toBe("Hello world");
    expect(lastWeb).toBe(true);
    expect(lastPrompt).toContain("<original_document>\nDOC\n</original_document>");
  });

  it("keeps the source path and saves a copy to a chosen location", async () => {
    const json = { "content-type": "application/json" };
    const created = await (
      await fetch(`${base}/api/docs`, { method: "POST", headers: json, body: JSON.stringify({ markdown: "# S\n\nbody", filePath: "/src/s.md" }) })
    ).json();
    expect(created.filePath).toBe("/src/s.md");
    expect(created.storePath).toBe(join(dir, "docs", `${created.id}.json`));

    const saveAs = (body: unknown) =>
      fetch(`${base}/api/docs/${created.id}/save-as`, { method: "POST", headers: json, body: JSON.stringify(body) });
    const saved = await (await saveAs({ path: "~/out/s.md" })).json();
    expect(saved.filePath).toBe(join(dir, "out", "s.md"));
    expect(await readFile(join(dir, "out", "s.md"), "utf8")).toBe("# S\n\nbody");

    await writeFile(join(dir, "taken.md"), "keep me");
    expect((await saveAs({ path: "~/taken.md" })).status).toBe(409);
    expect(await readFile(join(dir, "taken.md"), "utf8")).toBe("keep me");
    expect((await saveAs({ path: "~/taken.md", overwrite: true })).status).toBe(200);
    expect(await readFile(join(dir, "taken.md"), "utf8")).toBe("# S\n\nbody");
    expect((await saveAs({ path: "~/bad.txt" })).status).toBe(400);
  });

  it("lists templates without their bodies", async () => {
    const list = await (await fetch(`${base}/api/templates`)).json();
    expect(list.map((t: { id: string }) => t.id)).toContain("prd");
    expect(list[0]).toEqual({ id: expect.any(String), name: expect.any(String), short: expect.any(String), description: expect.any(String) });
    expect(list.find((t: { id: string }) => t.id === "prd").short).toBe("PRD");
  });

  it("stores the template a document follows and lists it", async () => {
    const json = { "content-type": "application/json" };
    const created = await (
      await fetch(`${base}/api/docs`, { method: "POST", headers: json, body: JSON.stringify({ markdown: "# P\n\nx", template: "prd" }) })
    ).json();
    expect(created.template).toBe("prd");
    const list = await (await fetch(`${base}/api/docs`)).json();
    expect(list.find((d: { id: string }) => d.id === created.id).template).toBe("prd");
  });

  it("fills the chosen template in start mode and rejects an unknown one", async () => {
    const ask = (template: string) =>
      fetch(`${base}/api/ask`, { method: "POST", body: JSON.stringify({ mode: "start", question: "Orders", template }) });
    expect(await (await ask("system-design")).text()).toBe("Hello world");
    expect(lastPrompt).toContain("## 1. Full system");
    expect(lastPrompt).toContain("<topic>\nOrders\n</topic>");
    const bad = await ask("nope");
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toContain("unknown template");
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
