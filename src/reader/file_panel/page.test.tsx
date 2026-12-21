import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, FileExistsError, type Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import FilePanel from "./page";

const doc: Doc = {
  id: "d1",
  title: "Raft Consensus",
  markdown: "# Raft",
  versions: [],
  updatedAt: "",
  storePath: "/home/u/.deep-read/docs/d1.json",
};

describe("FilePanel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows where the document lives and suggests a save path", () => {
    renderWithTheme(<FilePanel doc={doc} onSaved={vi.fn()} />);
    expect(screen.getByText("Not saved to a file yet")).toBeInTheDocument();
    expect(screen.getByText("/home/u/.deep-read/docs/d1.json")).toBeInTheDocument();
    expect(screen.getByLabelText("Save as path")).toHaveValue("~/Documents/raft-consensus.md");
  });

  it("saves to the typed path, asking before overwriting an existing file", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const saveAs = vi
      .spyOn(api, "saveAs")
      .mockRejectedValueOnce(new FileExistsError("/home/u/notes/raft.md"))
      .mockResolvedValueOnce({ ...doc, filePath: "/home/u/notes/raft.md" });
    renderWithTheme(<FilePanel doc={doc} onSaved={onSaved} />);

    const input = screen.getByLabelText("Save as path");
    await user.clear(input);
    await user.type(input, "~/notes/raft.md");
    await user.click(screen.getByRole("button", { name: "Save as" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("/home/u/notes/raft.md already exists.");
    expect(onSaved).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Overwrite" }));
    expect(saveAs).toHaveBeenLastCalledWith("d1", "~/notes/raft.md", true);
    expect(await screen.findByRole("status")).toHaveTextContent("Saved to /home/u/notes/raft.md");
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ filePath: "/home/u/notes/raft.md" }));
  });

  it("shows server errors", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "saveAs").mockRejectedValue(new Error("The file name must end in .md or .markdown"));
    renderWithTheme(<FilePanel doc={doc} onSaved={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Save as" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(".md or .markdown");
  });
});
