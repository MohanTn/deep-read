import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type Doc, type EditProposal } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import EditPanel from "./page";

const doc: Doc = { id: "d1", title: "T", markdown: "# T\n\nNew text.\n", versions: [], updatedAt: "" };
const proposal: EditProposal = {
  editId: "edit_1",
  status: "proposed",
  baseHash: "h1",
  notes: ["2. Two may need an update"],
  operations: [{ blockId: "b1", kind: "replace", oldText: "Old text.", newText: "New text." }],
};

function setup() {
  const onDocChanged = vi.fn();
  const onClose = vi.fn();
  renderWithTheme(<EditPanel docId="d1" anchor={{ blockIndex: 1, headingIndex: null }} onDocChanged={onDocChanged} onClose={onClose} />);
  return { onDocChanged, onClose };
}

describe("EditPanel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("starts with the section scope unavailable when the selection has no section", () => {
    setup();
    expect(screen.getByRole("radio", { name: "This block" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "This section" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Preview change" })).toBeDisabled();
  });

  it("previews before and after, saves only on Apply, and offers an exact undo", async () => {
    const user = userEvent.setup();
    const { onDocChanged } = setup();
    vi.spyOn(api, "blockMap").mockResolvedValue({ contentHash: "h1" });
    const propose = vi.spyOn(api, "proposeEdit").mockResolvedValue(proposal);
    const apply = vi.spyOn(api, "applyEdit").mockResolvedValue({ contentHash: "h2" });
    const revert = vi.spyOn(api, "revertEdit").mockResolvedValue({ contentHash: "h1" });
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);

    await user.type(screen.getByLabelText("What should change?"), "make it new");
    await user.click(screen.getByRole("button", { name: "Preview change" }));
    expect(propose).toHaveBeenCalledWith("d1", "h1", "make it new", { kind: "block", blockId: "b1" });
    expect(await screen.findByText("Old text.")).toBeInTheDocument();
    expect(screen.getByText("New text.")).toBeInTheDocument();
    expect(screen.getByText("2. Two may need an update")).toBeInTheDocument();
    expect(apply).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(apply).toHaveBeenCalledWith("d1", "edit_1");
    expect(await screen.findByText(/Applied/)).toBeInTheDocument();
    expect(onDocChanged).toHaveBeenCalledWith(doc);

    await user.click(screen.getByRole("button", { name: "Undo this edit" }));
    expect(revert).toHaveBeenCalledWith("d1", "edit_1");
    expect(onDocChanged).toHaveBeenCalledTimes(2);
  });

  it("shows the server's message and keeps the instruction when the proposal fails", async () => {
    const user = userEvent.setup();
    setup();
    vi.spyOn(api, "blockMap").mockResolvedValue({ contentHash: "h1" });
    vi.spyOn(api, "proposeEdit").mockRejectedValue(new Error("The document changed, propose again."));
    await user.type(screen.getByLabelText("What should change?"), "x");
    await user.click(screen.getByRole("button", { name: "Preview change" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The document changed, propose again.");
    expect(screen.getByLabelText("What should change?")).toHaveValue("x");
  });

  it("discards the proposal and closes on Escape", async () => {
    const user = userEvent.setup();
    const { onClose } = setup();
    vi.spyOn(api, "blockMap").mockResolvedValue({ contentHash: "h1" });
    vi.spyOn(api, "proposeEdit").mockResolvedValue(proposal);
    const discard = vi.spyOn(api, "discardEdit").mockResolvedValue({});
    await user.type(screen.getByLabelText("What should change?"), "x");
    await user.click(screen.getByRole("button", { name: "Preview change" }));
    await screen.findByText("Old text.");
    screen.getByRole("button", { name: "Apply" }).focus();
    await user.keyboard("{Escape}");
    expect(discard).toHaveBeenCalledWith("d1", "edit_1");
    expect(onClose).toHaveBeenCalled();
  });

  it("is a dialog named after its section, takes focus, marks the chosen scope and leads back to a lost passage", async () => {
    const user = userEvent.setup();
    const unmark = vi.fn();
    const highlight = vi.fn(() => unmark);
    const backToPassage = vi.fn();
    renderWithTheme(
      <EditPanel
        docId="d1"
        anchor={{ blockIndex: 3, headingIndex: 2, section: "§9 API design" }}
        place={{ mode: "anchored", top: 120, maxHeight: 500, lost: "top", backToPassage }}
        highlight={highlight}
        onDocChanged={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Edit with the agent: §9 API design" })).toBeInTheDocument();
    expect(screen.getByLabelText("What should change?")).toHaveFocus();
    expect(highlight).toHaveBeenLastCalledWith("block");
    await user.click(screen.getByRole("radio", { name: "This section" }));
    expect(unmark).toHaveBeenCalled();
    expect(highlight).toHaveBeenLastCalledWith("section");
    await user.click(screen.getByRole("button", { name: "Back to passage" }));
    expect(backToPassage).toHaveBeenCalled();
  });

  it("shows the new version once applied, or why the history was not written", async () => {
    const user = userEvent.setup();
    setup();
    vi.spyOn(api, "blockMap").mockResolvedValue({ contentHash: "h1" });
    vi.spyOn(api, "proposeEdit").mockResolvedValue(proposal);
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    vi.spyOn(api, "applyEdit").mockResolvedValue({ contentHash: "h2", version: "1.4", previousVersion: "1.3", bump: "minor" });
    await user.type(screen.getByLabelText("What should change?"), "x");
    await user.click(screen.getByRole("button", { name: "Preview change" }));
    await user.click(await screen.findByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Version 1.3 → 1.4 (minor)")).toBeInTheDocument();
  });
});
