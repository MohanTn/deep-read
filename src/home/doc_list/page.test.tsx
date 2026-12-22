import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import DocList from "./page";
import { formatUpdated } from "./useDocList";

const templates = [
  { id: "explainer", name: "Explainer", short: "Explainer", description: "General knowledge with a flowchart." },
  { id: "prd", name: "Technical PRD", short: "PRD", description: "Requirements, schema and REST API." },
];

describe("DocList", () => {
  beforeEach(() => {
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude" });
  });
  afterEach(() => vi.restoreAllMocks());

  it("lists recent documents with their template and opens one", async () => {
    vi.spyOn(api, "listTemplates").mockResolvedValue(templates);
    vi.spyOn(api, "listDocs").mockResolvedValue([{ id: "a1", title: "Orders API", updatedAt: "2026-01-01T00:00:00Z", template: "prd" }]);
    renderWithTheme(<DocList />);
    const table = await within(screen.getByRole("main")).findByRole("table");
    const row = await within(table).findByRole("row", { name: /Orders API/ });
    expect(row).toHaveTextContent("Technical PRD");
    await userEvent.click(row);
    expect(window.location.hash).toBe("#/doc/a1");
    // The sidebar tags the same document with the template's short name.
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    await waitFor(() => expect(within(sidebar).getByRole("link", { name: /Orders API/ })).toHaveTextContent("PRD"));
  });

  it("badges every row and filters by one or more statuses", async () => {
    vi.spyOn(api, "listTemplates").mockResolvedValue([]);
    vi.spyOn(api, "listDocs").mockResolvedValue(
      ["One", "Two", "Three"].map((title, i) => ({ id: `d${i}`, title, updatedAt: "2026-01-01T00:00:00Z" })),
    );
    vi.spyOn(api, "listStatuses").mockResolvedValue([
      { path: "d0", status: "in-review", statusChangedAt: "" },
      { path: "d1", status: "done", statusChangedAt: "" },
    ]);
    renderWithTheme(<DocList />);
    const table = await within(screen.getByRole("main")).findByRole("table");
    await waitFor(() => expect(within(table).getByRole("row", { name: /One/ })).toHaveTextContent("In review"));
    expect(within(table).getByRole("row", { name: /Three/ })).toHaveTextContent("Draft");

    const filters = within(screen.getByRole("group", { name: "Filter by status" }));
    await userEvent.click(filters.getByRole("button", { name: /In review/ }));
    expect(within(screen.getByRole("main")).getAllByRole("row")).toHaveLength(2);
    expect(screen.getByText("1 document")).toBeInTheDocument();
    await userEvent.click(filters.getByRole("button", { name: /Done/ }));
    expect(screen.getByText("2 documents")).toBeInTheDocument();
    await userEvent.click(filters.getByRole("button", { name: /In review/ }));
    await userEvent.click(filters.getByRole("button", { name: /Done/ }));
    await userEvent.click(filters.getByRole("button", { name: /Approved/ }));
    expect(screen.getByText("No documents with this status.")).toBeInTheDocument();
  });

  it("writes free-form when no templates are available", async () => {
    vi.spyOn(api, "listTemplates").mockRejectedValue(new Error("offline"));
    vi.spyOn(api, "listDocs").mockResolvedValue([]);
    const ask = vi.spyOn(api, "ask").mockResolvedValue("# Raft\n\nConsensus.");
    const create = vi.spyOn(api, "createDoc").mockResolvedValue({ id: "n1", title: "Raft", markdown: "", versions: [], updatedAt: "" });
    renderWithTheme(<DocList />);
    await userEvent.type(screen.getByLabelText("Topic"), "Explain Raft");
    await userEvent.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(window.location.hash).toBe("#/doc/n1"));
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(ask.mock.calls[0][0]).toEqual({ mode: "start", question: "Explain Raft" });
    expect(create).toHaveBeenCalledWith("# Raft\n\nConsensus.", undefined, undefined);
  });

  it("defaults to the first template card and generates with the one picked", async () => {
    vi.spyOn(api, "listTemplates").mockResolvedValue(templates);
    vi.spyOn(api, "listDocs").mockResolvedValue([]);
    const ask = vi.spyOn(api, "ask").mockResolvedValue("# Orders\n");
    const create = vi.spyOn(api, "createDoc").mockResolvedValue({ id: "n2", title: "Orders", markdown: "", versions: [], updatedAt: "" });
    renderWithTheme(<DocList />);
    expect(await screen.findByRole("radio", { name: /Explainer/ })).toBeChecked();
    expect(screen.getByText("General knowledge with a flowchart.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: /Technical PRD/ }));
    expect(screen.getByRole("radio", { name: /Technical PRD/ })).toBeChecked();
    await userEvent.type(screen.getByLabelText("Topic"), "Orders API");
    await userEvent.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(window.location.hash).toBe("#/doc/n2"));
    expect(ask.mock.calls[0][0]).toEqual({ mode: "start", question: "Orders API", template: "prd" });
    expect(create).toHaveBeenCalledWith("# Orders\n", undefined, "prd");
  });

  it("marks New as current and has no chat column", async () => {
    vi.spyOn(api, "listTemplates").mockResolvedValue([]);
    vi.spyOn(api, "listDocs").mockResolvedValue([]);
    renderWithTheme(<DocList />);
    expect(await screen.findByText("No document open")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Chat" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chat" })).not.toBeInTheDocument();
  });
});

describe("formatUpdated", () => {
  const now = new Date(2026, 11, 21, 15, 0);
  it("shows today with the time, yesterday, and a short date before that", () => {
    expect(formatUpdated(new Date(2026, 11, 21, 14, 2).toISOString(), now)).toBe("Today 14:02");
    expect(formatUpdated(new Date(2026, 11, 20, 9, 0).toISOString(), now)).toBe("Yesterday");
    expect(formatUpdated(new Date(2026, 11, 18, 9, 0).toISOString(), now)).toMatch(/Dec/);
  });
});
