import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, FileExistsError, type Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import SaveAs from "./page";

const doc: Doc = { id: "d1", title: "Raft Consensus", markdown: "# Raft", versions: [], updatedAt: "" };

describe("SaveAs", () => {
  afterEach(() => vi.restoreAllMocks());

  it("suggests a path from the title and closes on Cancel", async () => {
    const onClose = vi.fn();
    renderWithTheme(<SaveAs doc={doc} onSaved={vi.fn()} onClose={onClose} />);
    expect(screen.getByLabelText("Save as path")).toHaveValue("~/Documents/raft-consensus.md");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("saves to the typed path, asking before overwriting an existing file", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const saveAs = vi
      .spyOn(api, "saveAs")
      .mockRejectedValueOnce(new FileExistsError("/home/u/notes/raft.md"))
      .mockResolvedValueOnce({ ...doc, filePath: "/home/u/notes/raft.md" });
    renderWithTheme(<SaveAs doc={doc} onSaved={onSaved} onClose={vi.fn()} />);

    const input = screen.getByLabelText("Save as path");
    await user.clear(input);
    await user.type(input, "~/notes/raft.md");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("/home/u/notes/raft.md already exists.");
    expect(onSaved).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Overwrite" }));
    expect(saveAs).toHaveBeenLastCalledWith("d1", "~/notes/raft.md", true);
    expect(await screen.findByRole("status")).toHaveTextContent("Saved to /home/u/notes/raft.md");
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ filePath: "/home/u/notes/raft.md" }));
  });

  it("shows server errors", async () => {
    vi.spyOn(api, "saveAs").mockRejectedValue(new Error("The file name must end in .md or .markdown"));
    renderWithTheme(<SaveAs doc={doc} onSaved={vi.fn()} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(".md or .markdown");
  });
});
