// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import type { RunAgent } from "./agent.ts";
import { createDocStore } from "./docStore.ts";
import type { EditEvent } from "./edits.ts";
import { createApp } from "./index.ts";
import { hashOf } from "./splice.ts";

const MD = "# Title\n\nIntro paragraph.\n\n## 1. One\n\nFirst user para.\n\n## 2. Two\n\nSecond user para.\n";

describe("surgical edits API", () => {
  let dir: string;
  let base: string;
  let server: ReturnType<typeof createApp>;
  let answers: string[];
  let prompts: string[];
  let events: EditEvent[];
  let docId: string;
  let release: (() => void) | undefined;
  const json = { "content-type": "application/json" };

  const runAgent: RunAgent = async (prompt, onChunk) => {
    prompts.push(prompt);
    if (release === undefined) onChunk(answers.shift() ?? "");
    else await new Promise<void>((r) => (release = () => (onChunk(answers.shift() ?? ""), r())));
  };

  const call = (path: string, method = "GET", body?: unknown) =>
    fetch(`${base}/api/docs/${docId}${path}`, { method, headers: json, body: body === undefined ? undefined : JSON.stringify(body) });
  const propose = (target: unknown, instruction = "do it", baseHash = hashOf(MD)) => call("/edits", "POST", { baseHash, instruction, target });
  const current = async () => ((await (await fetch(`${base}/api/docs/${docId}`)).json()) as { markdown: string }).markdown;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "deep-read-edits-"));
    answers = [];
    prompts = [];
    events = [];
    release = undefined;
    const store = createDocStore(dir);
    docId = (await store.create(MD)).id;
    server = createApp({ store, runAgent, staticDir: dir, agentName: "claude", onEditEvent: (e) => events.push(e) });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    server.close();
    await rm(dir, { recursive: true, force: true });
  });

  it("lists blocks with a content hash", async () => {
    const body = await (await call("/blocks")).json();
    expect(body.contentHash).toBe(hashOf(MD));
    expect(body.blocks[1]).toEqual({ id: "b1", type: "paragraph", startOffset: 9, endOffset: 25 });
  });

  it("sends the model only the target, the outline and neighbours, and does not write on propose", async () => {
    answers.push("Intro, reworded.");
    const res = await propose({ kind: "block", blockId: "b1" });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ status: "proposed", operations: [{ blockId: "b1", kind: "replace", oldText: "Intro paragraph.", newText: "Intro, reworded." }] });
    expect(prompts[0]).toContain("<block>\nIntro paragraph.\n</block>");
    expect(prompts[0]).not.toContain("Second user para.");
    expect(await current()).toBe(MD);
  });

  it("applies a block edit, changing nothing outside it, then undoes it exactly", async () => {
    answers.push("Intro, reworded.");
    const { editId } = await (await propose({ kind: "block", blockId: "b1" })).json();
    const applied = await (await call(`/edits/${editId}/applications`, "POST", {})).json();
    expect(applied).toMatchObject({ status: "applied", contentHash: hashOf(MD.replace("Intro paragraph.", "Intro, reworded.")) });
    expect(await current()).toBe(MD.replace("Intro paragraph.", "Intro, reworded."));
    // Applying twice returns the original result.
    expect(await (await call(`/edits/${editId}/applications`, "POST", {})).json()).toEqual(applied);

    const reverted = await (await call("/reversions", "POST", { editId })).json();
    expect(reverted).toEqual({ editId, status: "reverted", contentHash: hashOf(MD) });
    expect(await current()).toBe(MD);
    expect((await call("/reversions", "POST", { editId })).status).toBe(404);
    expect(events.map((e) => e.event)).toEqual(["edit_proposed", "edit_applied", "edit_reverted"]);
  });

  it("rewrites one section and leaves the others identical", async () => {
    answers.push("## 1. One\n\nRewritten.\n\nNOTE: 2. Two may need an update");
    const body = await (await propose({ kind: "section", blockId: "b2" })).json();
    expect(body.notes).toEqual(["2. Two may need an update"]);
    await call(`/edits/${body.editId}/applications`, "POST", {});
    expect(await current()).toBe(MD.replace("First user para.", "Rewritten."));
  });

  it("retries once with the problems, then rejects with MODEL_OUTPUT_INVALID and leaves the file alone", async () => {
    answers.push("## 1. Uno\n\nBad.", "## 1. Eins\n\nStill bad.");
    const res = await propose({ kind: "section", blockId: "b2" });
    const body = await res.json();
    expect(res.status).toBe(502);
    expect(body.error).toMatchObject({ code: "MODEL_OUTPUT_INVALID", message: expect.any(String) });
    expect(prompts[1]).toContain("Headings of level 1 or 2 changed");
    expect(await current()).toBe(MD);
  });

  it("accepts a valid retry and counts it", async () => {
    answers.push("## 1. Uno\n\nBad.", "## 1. One\n\nGood.");
    expect((await propose({ kind: "section", blockId: "b2" })).status).toBe(200);
    expect(events[0]).toMatchObject({ event: "edit_proposed", retryCount: 1 });
  });

  it("applies scattered find and replace operations all or none", async () => {
    answers.push(
      JSON.stringify([
        { blockId: "b3", kind: "replace", find: "user", newText: "member" },
        { blockId: "b5", kind: "replace", find: "user", newText: "member" },
      ]),
    );
    const { editId, operations } = await (await propose({ kind: "scattered" }, "rename user to member")).json();
    expect(operations).toHaveLength(2);
    await call(`/edits/${editId}/applications`, "POST", {});
    expect(await current()).toBe(MD.replaceAll("user", "member"));

    // A find that matches twice is rejected twice, so nothing is proposed.
    answers.push(JSON.stringify([{ blockId: "b1", kind: "replace", find: "r", newText: "x" }]), "[]");
    expect((await propose({ kind: "scattered" }, "x", hashOf(await current()))).status).toBe(502);
  });

  it("answers CONFLICT when the file changed after the proposal", async () => {
    answers.push("New intro.");
    const { editId } = await (await propose({ kind: "block", blockId: "b1" })).json();
    await fetch(`${base}/api/docs/${docId}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: `${MD}Extra.\n` }) });
    const res = await call(`/edits/${editId}/applications`, "POST", {});
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("CONFLICT");
    expect(await current()).toBe(`${MD}Extra.\n`);
    // A stale baseHash is refused at proposal time too.
    expect((await propose({ kind: "block", blockId: "b1" })).status).toBe(409);
  });

  it("refuses to undo over a later change", async () => {
    answers.push("New intro.");
    const { editId } = await (await propose({ kind: "block", blockId: "b1" })).json();
    await call(`/edits/${editId}/applications`, "POST", {});
    await fetch(`${base}/api/docs/${docId}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: "# Other\n" }) });
    expect((await call("/reversions", "POST", { editId })).status).toBe(409);
    expect(await current()).toBe("# Other\n");
  });

  it("discards a proposal and refuses to apply it", async () => {
    answers.push("New intro.");
    const { editId } = await (await propose({ kind: "block", blockId: "b1" })).json();
    expect(await (await call(`/edits/${editId}`, "DELETE")).json()).toEqual({ editId, status: "discarded" });
    expect((await call(`/edits/${editId}/applications`, "POST", {})).status).toBe(409);
    expect((await call(`/edits/${editId}`, "DELETE")).status).toBe(200);
    expect((await call("/edits/edit_nope/applications", "POST", {})).status).toBe(404);
  });

  it("validates input and limits one proposal at a time", async () => {
    expect((await propose({ kind: "block" })).status).toBe(400);
    expect((await propose({ kind: "block", blockId: "b1" }, "")).status).toBe(400);
    expect((await propose({ kind: "block", blockId: "b99" })).status).toBe(404);
    expect((await propose({ kind: "section", blockId: "b1" })).status).toBe(400);

    release = () => {};
    answers.push("Slow intro.");
    const first = propose({ kind: "block", blockId: "b1" });
    await vi.waitFor(() => expect(prompts.length).toBeGreaterThan(0));
    const second = await propose({ kind: "block", blockId: "b1" });
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBeTruthy();
    release();
    expect((await first).status).toBe(200);
  });

  const TEMPLATED = `# T: Technical PRD\n\n| Field | Value |\n|---|---|\n| Document type | Technical PRD |\n| Version | 1.3 |\n\n> **Summary.** S.\n\n## 1. One\n\nFirst user para.\n\n## 2. Two\n\n${"Second user para. ".repeat(30).trim()}\n`;
  const useTemplated = () => fetch(`${base}/api/docs/${docId}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: TEMPLATED }) });
  const blockOf = async (text: string) => {
    const { blocks, contentHash } = await (await call("/blocks")).json();
    const markdown = await current();
    const block = blocks.find((b: { startOffset: number; endOffset: number }) => markdown.slice(b.startOffset, b.endOffset).startsWith(text));
    return { blockId: block.id as string, contentHash: contentHash as string };
  };
  const edit = async (text: string, answer: string) => {
    const { blockId, contentHash } = await blockOf(text);
    answers.push(answer);
    const { editId } = await (await propose({ kind: "block", blockId }, "do it", contentHash)).json();
    return (await call(`/edits/${editId}/applications`, "POST", {})).json();
  };

  it("records a version row per applied edit, keeps the header in step, and undo takes both back", async () => {
    await useTemplated();
    const applied = await edit("First user para.", "First member para.\nSUMMARY: Renamed user | to member");
    expect(applied).toMatchObject({ version: "1.4", previousVersion: "1.3", bump: "minor", scope: "1. One" });
    const markdown = await current();
    expect(markdown).toContain("| Version | 1.4 |");
    expect(markdown).toContain("| Renamed user to member | 1. One | minor (");
    expect(markdown).not.toContain("SUMMARY:");

    const history = await (await call("/versions")).json();
    expect(history).toMatchObject({ currentVersion: "1.4", headerInSync: true });
    expect(history.versions.map((v: { version: string }) => v.version)).toEqual(["1.3", "1.4"]);
    expect((await (await call("/versions?limit=1")).json()).versions).toHaveLength(1);
    expect((await call("/versions?limit=0")).status).toBe(400);
    expect(events.map((e) => e.event)).toEqual(["edit_proposed", "version_backfilled", "version_bumped", "edit_applied"]);

    await call("/reversions", "POST", { editId: applied.editId });
    expect(await current()).toBe(TEMPLATED);
  });

  it("bumps the major number when the edit rewrites a fifth of the document or more", async () => {
    await useTemplated();
    const applied = await edit("Second user para.", "Rewritten.");
    expect(applied).toMatchObject({ version: "2.0", bump: "major" });
    expect(applied.changedShare).toBeGreaterThan(0.2);
    expect(await current()).toContain("| Edited a block | 2. Two | major (");
  });

  it("keeps the Versions section out of reach of ordinary edits", async () => {
    await useTemplated();
    await edit("First user para.", "First member para.");
    const { blockId, contentHash } = await blockOf("| Version | Date");
    expect((await propose({ kind: "block", blockId }, "x", contentHash)).status).toBe(400);
    expect((await propose({ kind: "section", blockId: "b0" }, "x", contentHash)).status).toBe(400);

    prompts.length = 0;
    const op = JSON.stringify([{ blockId, kind: "delete" }]);
    answers.push(op, op);
    expect((await propose({ kind: "scattered" }, "x", contentHash)).status).toBe(502);
    expect(prompts[0]).not.toContain("| Version | Date");
    expect(prompts[1]).toContain("maintained automatically");
  });

  it("still saves the edit when versioning fails, and says why", async () => {
    const foreign = `${TEMPLATED}\n## Versions\n\n| Release | Node |\n|---|---|\n| 1 | 20 |\n`;
    await fetch(`${base}/api/docs/${docId}`, { method: "PUT", headers: json, body: JSON.stringify({ markdown: foreign }) });
    const applied = await edit("First user para.", "Changed.");
    expect(applied.versionError).toMatch(/other columns/);
    expect(await current()).toBe(foreign.replace("First user para.", "Changed."));
    expect(events.map((e) => e.event)).toContain("edit_version_write_failed");
  });

  it("serves nothing when the feature flag is off", async () => {
    const off = createApp({ store: createDocStore(dir), runAgent, staticDir: dir, agentName: "claude", surgicalEdits: false });
    await new Promise<void>((r) => off.listen(0, "127.0.0.1", r));
    const res = await fetch(`http://127.0.0.1:${(off.address() as AddressInfo).port}/api/docs/${docId}/blocks`);
    expect(res.status).toBe(404);
    off.close();
  });
});
