// @vitest-environment node
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDocStore } from "./docStore.ts";
import { createApp } from "./index.ts";
import { headerStatus, localActor, parseStatus, writeHeaderStatus, type StatusEvent } from "./status.ts";

const doc = (status?: string) =>
  `# Title\n\n| Field | Value |\n|---|---|\n| Document type | Technical PRD |\n${status === undefined ? "" : `| Status | ${status} |\n`}| Version | 0.1 |\n\n## 1. One\n\n| Item | Status |\n|---|---|\n| Status | Open |\n`;

describe("header status row", () => {
  it("parses the four values case-insensitively and nothing else", () => {
    expect(["DRAFT", " In review ", "in-review", "Approved", "done"].map(parseStatus)).toEqual(["draft", "in-review", "in-review", "approved", "done"]);
    expect(parseStatus("{{Draft / In review / Approved}}")).toBeNull();
  });

  it("changes only the value cell", () => {
    const written = writeHeaderStatus(doc("Draft"), "approved");
    expect(written?.markdown).toBe(doc("Approved"));
    expect(written?.previousRowValue).toBe("Draft");
    const crlf = doc("Draft").replaceAll("\n", "\r\n");
    expect(writeHeaderStatus(crlf, "done")?.markdown).toBe(doc("Done").replaceAll("\n", "\r\n"));
  });

  it("inserts a missing row after Document type only when asked", () => {
    expect(writeHeaderStatus(doc(), "done")).toBeNull();
    expect(writeHeaderStatus(doc(), "done", true)).toMatchObject({ markdown: doc("Done"), rowInserted: true });
    expect(writeHeaderStatus("# No table\n\nText.\n", "done", true)).toBeNull();
  });

  it("ignores tables below the first section or inside code", () => {
    expect(headerStatus("# T\n\n## 1. One\n\n| Field | Value |\n|---|---|\n| Status | Done |\n")).toBeUndefined();
    expect(headerStatus("# T\n\n```\n| Field | Value |\n|---|---|\n| Status | Done |\n```\n")).toBeUndefined();
  });

  it("never records an email address as the actor", () => {
    expect(localActor("jane@corp.example")).toBe("jane");
    expect(localActor("x".repeat(80))).toHaveLength(64);
    expect(localActor("")).toBe("local");
  });
});

describe("document status API", () => {
  let dir: string;
  let base: string;
  let close: () => void;
  let store: ReturnType<typeof createDocStore>;
  let file: string;
  let events: StatusEvent[];

  let answer = "";

  async function start(options: { documentStatus?: boolean; statusHeaderSync?: boolean } = {}) {
    const app = createApp({
      store,
      runAgent: async (_prompt, onText) => onText(answer),
      staticDir: dir,
      agentName: "claude",
      statusFile: file,
      onStatusEvent: (e) => events.push(e),
      ...options,
    });
    await new Promise<void>((done) => app.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    close = () => app.close();
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "deep-read-status-"));
    store = createDocStore(join(dir, "docs"));
    file = join(dir, "metadata.json");
    events = [];
    await start();
  });
  afterEach(async () => {
    close();
    await rm(dir, { recursive: true, force: true });
  });

  const json = async (res: Response) => ({ code: res.status, body: await res.json() });
  const get = (path: string) => fetch(`${base}/api/v1${path}`).then(json);
  const patch = (id: string, body: unknown) =>
    fetch(`${base}/api/v1/documents/${id}/status`, { method: "PATCH", body: JSON.stringify(body) }).then(json);
  const markdownOf = async (id: string) => (await store.get(id))!.markdown;
  const put = (id: string, markdown: string) =>
    fetch(`${base}/api/docs/${id}`, { method: "PUT", body: JSON.stringify({ markdown }) });

  it("backfills from the header once, without touching documents", async () => {
    const reviewed = await store.create(doc("In review"));
    const plain = await store.create("# Plain\n\ntext\n");
    const first = await get("/documents");
    expect(first.body.counts).toEqual({ draft: 1, inReview: 1, approved: 0, done: 0 });
    await get("/documents");
    const history = await get(`/documents/${reviewed.id}/status-history`);
    expect(history.body.history).toHaveLength(1);
    expect(history.body.history[0]).toMatchObject({ fromStatus: null, toStatus: "in-review", source: "backfill" });
    expect(await markdownOf(plain.id)).toBe("# Plain\n\ntext\n");
    expect(events.filter((e) => e.event === "document_status_backfilled")).toHaveLength(1);
  });

  it("changes a status, rewrites only the header row and records history", async () => {
    const { id } = await store.create(doc("Draft"));
    const changed = await patch(id, { status: "approved", expectedStatus: "draft" });
    expect(changed).toMatchObject({ code: 200, body: { status: "approved", previousStatus: "draft", headerRowUpdated: true } });
    expect(await markdownOf(id)).toBe(doc("Approved"));
    expect((await store.get(id))!.versions).toHaveLength(0);
    const history = (await get(`/documents/${id}/status-history`)).body.history;
    expect(history[0]).toMatchObject({ fromStatus: "draft", toStatus: "approved", source: "api" });
    expect((await get(`/documents/${id}/status`)).body.allowedTransitions).toEqual(["draft", "in-review", "done"]);
    expect(await readFile(file, "utf8")).not.toContain("@");
  });

  it("refuses a repeat, a stale expectedStatus and an unknown value", async () => {
    const { id } = await store.create(doc("Approved"));
    expect((await patch(id, { status: "approved" })).code).toBe(409);
    expect((await patch(id, { status: "done", expectedStatus: "draft" })).code).toBe(409);
    const bad = await patch(id, { status: "shipped" });
    expect(bad.code).toBe(400);
    expect(bad.body.error).toMatchObject({ code: "VALIDATION_FAILED", details: [{ field: "status", issue: "one of draft, in-review, approved, done" }] });
    expect((await get(`/documents/${id}/status-history`)).body.history).toHaveLength(1);
    expect(events.filter((e) => e.event === "document_status_change_failed")).toHaveLength(3);
  });

  it("rejects paths outside the library and unknown documents", async () => {
    expect((await get("/documents/..%2Fsecret/status")).code).toBe(403);
    expect((await get("/documents/missing/status")).code).toBe(404);
    expect((await get("/documents?status=shipped")).code).toBe(400);
    expect((await get("/documents?limit=0")).code).toBe(400);
  });

  it("filters and pages the list", async () => {
    for (const s of ["Draft", "Done", "Done"]) await store.create(doc(s));
    const first = await get("/documents?status=done&limit=1");
    expect(first.body.documents).toHaveLength(1);
    const second = await get(`/documents?status=done&limit=1&cursor=${first.body.nextCursor}`);
    expect(second.body.nextCursor).toBeNull();
    expect(second.body.documents[0].path).not.toBe(first.body.documents[0].path);
  });

  it("keeps the header row in step through saves and undo", async () => {
    const { id } = await store.create(doc("Draft"));
    await patch(id, { status: "in-review" });
    await put(id, doc("Draft").replace("## 1. One", "## 1. Changed"));
    expect(await markdownOf(id)).toBe(doc("In review").replace("## 1. One", "## 1. Changed"));
    await patch(id, { status: "done" });
    await fetch(`${base}/api/docs/${id}/undo`, { method: "POST" });
    expect(await markdownOf(id)).toBe(doc("Done"));
  });

  it("keeps the status through a surgical edit of the header, which can still be undone", async () => {
    const { id } = await store.create(doc("Draft"));
    await patch(id, { status: "in-review" });
    const url = `${base}/api/docs/${id}`;
    const map = await (await fetch(`${url}/blocks`)).json();
    const table = map.blocks.find((b: { type: string }) => b.type === "table");
    answer = "| Field | Value |\n|---|---|\n| Document type | Spec |\n| Status | Draft |\n| Version | 0.1 |";
    const body = JSON.stringify({ baseHash: map.contentHash, instruction: "rename the type", target: { kind: "block", blockId: table.id } });
    const proposal = await (await fetch(`${url}/edits`, { method: "POST", body })).json();
    await fetch(`${url}/edits/${proposal.editId}/applications`, { method: "POST" });
    expect(headerStatus(await markdownOf(id))).toBe("In review");
    expect(await markdownOf(id)).toContain("| Document type | Spec |");
    const reverted = await fetch(`${url}/reversions`, { method: "POST", body: JSON.stringify({ editId: proposal.editId }) });
    expect(reverted.status).toBe(200);
    expect(headerStatus(await markdownOf(id))).toBe("In review");
  });

  it("drops the record of a deleted document on the next list", async () => {
    const { id } = await store.create(doc("Done"));
    await get("/documents");
    await rm(store.pathOf(id));
    await get("/documents");
    expect(JSON.parse(await readFile(file, "utf8")).documents).toEqual({});
  });

  it("keeps documents readable when the sidecar is corrupt, and never overwrites it", async () => {
    const { id } = await store.create(doc("Done"));
    await writeFile(file, "not json");
    expect((await get("/documents")).body.documents[0].status).toBe("draft");
    expect((await get(`/documents/${id}/status`)).body.status).toBe("draft");
    expect((await patch(id, { status: "approved" })).code).toBe(500);
    expect((await put(id, doc("Draft"))).status).toBe(200);
    expect(await readFile(file, "utf8")).toBe("not json");
  });

  it.skipIf(process.getuid?.() === 0)("refuses to rewrite a read-only document", async () => {
    const { id } = await store.create(doc("Draft"));
    await chmod(store.pathOf(id), 0o444);
    expect((await patch(id, { status: "done" })).code).toBe(403);
    expect((await get(`/documents/${id}/status`)).body.status).toBe("draft");
  });

  it("rate limits a client past 600 requests a minute", async () => {
    for (let i = 0; i < 600; i++) await get("/documents/missing/status");
    const res = await fetch(`${base}/api/v1/documents`);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("leaves the header alone with header sync off", async () => {
    close();
    await start({ statusHeaderSync: false });
    const { id } = await store.create(doc("Draft"));
    expect((await patch(id, { status: "done" })).body.headerRowUpdated).toBe(false);
    expect(await markdownOf(id)).toBe(doc("Draft"));
  });

  it("answers 404 and backfills nothing with the feature off", async () => {
    close();
    await start({ documentStatus: false });
    await store.create(doc("Done"));
    expect((await get("/documents")).code).toBe(404);
    await expect(readFile(file)).rejects.toThrow();
  });

  it("backfills and lists 200 documents quickly", async () => {
    await Promise.all(Array.from({ length: 200 }, () => store.create(doc("Draft"))));
    const started = Date.now();
    expect((await get("/documents?limit=200")).body.documents).toHaveLength(200);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
