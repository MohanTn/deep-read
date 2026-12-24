// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatSession } from "./chatStore.ts";
import { createDocStore } from "./docStore.ts";
import { createApp } from "./index.ts";

const turns = [{ question: "Why?", answer: "Because." }];
const documentChat = { scope: { kind: "document" }, turns };
const selectionChat = { scope: { kind: "selection", label: "selection in §1", passage: "Para", selection: "a", start: 2, nth: 1 }, turns };

describe("chat sessions api", () => {
  let dir: string;
  let base: string;
  let docId: string;
  let stop: () => Promise<void>;

  /** Every start is a fresh server on the same folder. */
  async function start() {
    const app = createApp({ store: createDocStore(join(dir, "docs")), runAgent: async () => {}, staticDir: dir, agentName: "claude" });
    await new Promise<void>((r) => app.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    stop = () =>
      new Promise((r) => {
        app.close(() => r());
        app.closeAllConnections();
      });
  }

  const call = (method: string, path: string, body?: unknown) =>
    fetch(`${base}/api/docs/${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const put = (chatId: string, body: unknown, doc = docId) => call("PUT", `${doc}/chats/${chatId}`, body);
  const list = async (): Promise<ChatSession[]> => (await call("GET", `${docId}/chats`)).json();
  const folder = () => join(dir, "chats", docId);

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "deep-read-chats-"));
    docId = (await createDocStore(join(dir, "docs")).create("# T\n\nv1\n")).id;
    await start();
  });

  afterEach(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });

  it("returns an empty list for a document without chats and 404 for an unknown document", async () => {
    expect(await list()).toEqual([]);
    expect((await call("GET", "nope/chats")).status).toBe(404);
    expect((await put("a", documentChat, "nope")).status).toBe(404);
    expect((await call("DELETE", "nope/chats/a")).status).toBe(404);
  });

  it("saves whole sessions and lists them newest first, also after a restart", async () => {
    const first = await put("a", documentChat);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ id: "a", ...documentChat, updatedAt: expect.any(String) });
    await new Promise((r) => setTimeout(r, 5));
    await put("b", selectionChat);
    await new Promise((r) => setTimeout(r, 5));
    await put("a", { ...documentChat, turns: [...turns, ...turns] });

    await stop();
    await start();
    const chats = await list();
    expect(chats.map((c) => [c.id, c.turns.length])).toEqual([["a", 2], ["b", 1]]);
    expect(chats[1]).toMatchObject(selectionChat);
    expect((await readdir(folder())).sort()).toEqual(["a.json", "b.json"]);
  });

  it("rejects bad ids and leaves nothing on disk", async () => {
    for (const id of ["..%2F..%2Fdocs%2Fevil", "a%2Fb", "a.b", "%", "x".repeat(41)]) {
      expect((await put(id, documentChat)).status, id).toBe(400);
    }
    // These never reach the chat route, the URL is resolved first.
    for (const id of ["..", "a/b"]) expect((await put(id, documentChat)).status, id).toBe(404);
    expect(await readdir(dir)).not.toContain("chats");
    expect(await readdir(join(dir, "docs"))).not.toContain("evil.json");
  });

  it("rejects a missing scope, malformed turns and a session without turns", async () => {
    const bad = [
      {},
      "text",
      { turns },
      { ...documentChat, turns: [] },
      { ...documentChat, turns: [{ question: "Why?" }] },
      { ...selectionChat, scope: { ...selectionChat.scope, start: -1 } },
      { ...selectionChat, scope: { ...selectionChat.scope, nth: "1" } },
      { ...selectionChat, scope: { kind: "selection" } },
    ];
    for (const body of bad) expect((await put("a", body)).status, JSON.stringify(body)).toBe(400);
    expect(await list()).toEqual([]);
  });

  it("still loads selection chats saved without the copy number", async () => {
    const { nth: _nth, ...scope } = selectionChat.scope;
    expect((await put("old", { scope, turns })).status).toBe(200);
    expect((await list())[0].scope).toEqual(scope);
  });

  it("skips damaged files", async () => {
    await put("good", documentChat);
    await writeFile(join(folder(), "cut.json"), '{"id":"cut","sco');
    await writeFile(join(folder(), "shape.json"), '{"turns":"none"}');
    await writeFile(join(folder(), "null.json"), "null");
    expect((await list()).map((c) => c.id)).toEqual(["good"]);
  });

  it("keeps both a document edit and a chat saved at the same time", async () => {
    await Promise.all([call("PUT", docId, { markdown: "# T\n\nv2\n" }), put("a", documentChat)]);
    expect((await (await call("GET", docId)).json()).markdown).toBe("# T\n\nv2\n");
    expect(await list()).toHaveLength(1);
  });

  it("deletes a session for good, and again without an error", async () => {
    await put("a", documentChat);
    await put("b", documentChat);
    expect((await call("DELETE", `${docId}/chats/a`)).status).toBe(204);
    expect((await call("DELETE", `${docId}/chats/a`)).status).toBe(204);
    expect((await list()).map((c) => c.id)).toEqual(["b"]);
  });

  it("does not delete files outside the chat folder", async () => {
    await mkdir(folder(), { recursive: true });
    expect((await call("DELETE", `${docId}/chats/..%2F..%2Fdocs%2F${docId}`)).status).toBe(404);
    expect((await call("GET", docId)).status).toBe(200);
  });
});
