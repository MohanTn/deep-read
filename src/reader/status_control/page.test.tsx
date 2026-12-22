import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { relativeTime } from "../../lib/relativeTime";
import { renderWithTheme } from "../../test-utils";
import StatusControl from "./page";

const threeDaysAgo = () => new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 - 1000).toISOString();
const draft = () => ({ path: "abc", status: "draft" as const, statusChangedAt: threeDaysAgo() });
const saved = { id: "abc", title: "T", markdown: "# T", versions: [], updatedAt: "" };

describe("StatusControl", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the four values with the current one and when it changed", async () => {
    vi.spyOn(api, "getStatus").mockResolvedValue(draft());
    renderWithTheme(<StatusControl docId="abc" onDocChanged={() => {}} />);
    const select = await screen.findByRole("combobox", { name: "Document status" });
    expect(select).toHaveValue("draft");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Draft", "In review", "Approved", "Done"]);
    expect(screen.getByText("Changed 3 days ago")).toBeInTheDocument();
  });

  it("saves a change, confirms it, reloads the document and lists the history", async () => {
    vi.spyOn(api, "getStatus").mockResolvedValue(draft());
    const set = vi.spyOn(api, "setStatus").mockResolvedValue({ path: "abc", status: "in-review", statusChangedAt: new Date().toISOString() });
    vi.spyOn(api, "getDoc").mockResolvedValue(saved);
    vi.spyOn(api, "statusHistory").mockResolvedValue({
      history: [
        { id: "2", fromStatus: "draft", toStatus: "in-review", actor: "mo", source: "reader", createdAt: new Date().toISOString() },
        { id: "1", fromStatus: null, toStatus: "draft", actor: "mo", source: "backfill", createdAt: threeDaysAgo() },
      ],
    });
    const onDocChanged = vi.fn();
    renderWithTheme(<StatusControl docId="abc" onDocChanged={onDocChanged} />);
    await userEvent.selectOptions(await screen.findByRole("combobox"), "in-review");
    expect(set).toHaveBeenCalledWith("abc", "in-review", "draft");
    expect(await screen.findByRole("status")).toHaveTextContent("Status set to In review");
    await waitFor(() => expect(onDocChanged).toHaveBeenCalledWith(saved));
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    expect(await screen.findByText("Draft → In review")).toBeInTheDocument();
    expect(screen.getByText("Read from the document: Draft")).toBeInTheDocument();
  });

  it("goes back to the stored status and shows why when the change fails", async () => {
    vi.spyOn(api, "getStatus").mockResolvedValueOnce(draft()).mockResolvedValue({ ...draft(), status: "done" });
    vi.spyOn(api, "setStatus").mockRejectedValue(new Error("The status is now Done, reload and try again."));
    renderWithTheme(<StatusControl docId="abc" onDocChanged={() => {}} />);
    await userEvent.selectOptions(await screen.findByRole("combobox"), "approved");
    expect(await screen.findByRole("alert")).toHaveTextContent("The status is now Done");
    expect(screen.getByRole("combobox")).toHaveValue("done");
  });

  it("renders nothing when status tracking is off", async () => {
    const get = vi.spyOn(api, "getStatus").mockRejectedValue(new Error("not found"));
    renderWithTheme(<StatusControl docId="abc" onDocChanged={() => {}} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("calls only the local API", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ documents: [], nextCursor: null })));
    await Promise.all([api.listStatuses(), api.getStatus("a"), api.setStatus("a", "done", "draft"), api.statusHistory("a")]);
    expect(fetch.mock.calls.every(([url]) => String(url).startsWith("/api/v1/"))).toBe(true);
  });
});

describe("relativeTime", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  it("reads as a time ago", () => {
    expect(relativeTime("2026-12-22T11:59:30Z", now)).toBe("just now");
    expect(relativeTime("2026-12-22T10:00:00Z", now)).toBe("2 hours ago");
    expect(relativeTime("not a date", now)).toBe("");
  });
});
