import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import DocList from "./page";

describe("DocList", () => {
  beforeEach(() => {
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude" });
  });
  afterEach(() => vi.restoreAllMocks());

  it("lists saved documents", async () => {
    vi.spyOn(api, "listDocs").mockResolvedValue([{ id: "a1", title: "Kubernetes", updatedAt: "2026-01-01T00:00:00Z" }]);
    renderWithTheme(<DocList />);
    const main = within(screen.getByRole("main"));
    expect(await main.findByRole("link", { name: /Kubernetes/ })).toHaveAttribute("href", "#/doc/a1");
  });

  it("generates a new document from a topic and opens it", async () => {
    vi.spyOn(api, "listDocs").mockResolvedValue([]);
    const ask = vi.spyOn(api, "ask").mockResolvedValue("# Raft\n\nConsensus.");
    const create = vi.spyOn(api, "createDoc").mockResolvedValue({ id: "n1", title: "Raft", markdown: "", versions: [], updatedAt: "" });
    renderWithTheme(<DocList />);
    await userEvent.type(screen.getByLabelText("Start a new topic"), "Explain Raft");
    await userEvent.click(screen.getByRole("button", { name: "Explain" }));
    await waitFor(() => expect(window.location.hash).toBe("#/doc/n1"));
    expect(ask.mock.calls[0][0]).toEqual({ mode: "start", question: "Explain Raft" });
    expect(create).toHaveBeenCalledWith("# Raft\n\nConsensus.");
  });
});
