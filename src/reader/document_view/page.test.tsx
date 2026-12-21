import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import DocumentView from "./page";

const doc: Doc = {
  id: "abc",
  title: "Networking",
  markdown: "# Networking\n\nTCP uses a sliding window.\n\nUDP does not.\n",
  versions: [],
  updatedAt: "2026-01-01T00:00:00Z",
};

function selectText(node: Node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const sel = window.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(range);
}

describe("DocumentView", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders the document blocks", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    renderWithTheme(<DocumentView docId="abc" />);
    expect(await screen.findByText("TCP uses a sliding window.")).toBeInTheDocument();
    expect(within(screen.getByRole("article")).getByRole("heading", { name: "Networking" })).toBeInTheDocument();
  });

  it("opens the ask popup for selected text and merges the rewrite into that block", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    vi.spyOn(api, "ask").mockImplementation(async (body) => (body.mode === "merge" ? "TCP uses a **sliding window** (a credit system)." : "Credits."));
    const save = vi.spyOn(api, "saveDoc").mockImplementation(async (_id, markdown) => ({ ...doc, markdown, versions: [doc.markdown] }));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const para = await screen.findByText("TCP uses a sliding window.");
    selectText(para);
    fireEvent.mouseUp(para);
    await act(() => vi.advanceTimersByTimeAsync(1));

    await user.click(screen.getByRole("button", { name: "Ask" }));
    await user.type(screen.getByLabelText("Your question"), "What window?{Enter}");
    await screen.findByText("Credits.");
    await user.click(screen.getByRole("button", { name: "Merge into document" }));
    await user.click(await screen.findByRole("button", { name: "Accept rewrite" }));

    expect(save).toHaveBeenCalledWith(
      "abc",
      "# Networking\n\nTCP uses a **sliding window** (a credit system).\n\nUDP does not.\n",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
  });

  it("shows not found for a missing document", async () => {
    vi.spyOn(api, "getDoc").mockRejectedValue(new Error("404"));
    renderWithTheme(<DocumentView docId="nope" />);
    expect(await screen.findByText("Document not found.")).toBeInTheDocument();
  });
});
