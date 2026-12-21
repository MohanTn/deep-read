import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import ExportMenu from "./page";

const doc = (markdown: string, title: string): Doc => ({ id: "d1", title, markdown, versions: [], updatedAt: "" });

describe("ExportMenu", () => {
  it("lists every export format plus Save as, and closes on an outside click", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ExportMenu doc={doc("# T", "T")} onSaved={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Export ▾" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual([
      "Markdown (.md)",
      "Plain text (.txt)",
      "PDF (print)",
      "Copy for Confluence / Jira Cloud",
      "Copy Jira / Confluence wiki markup",
      "Save as…",
    ]);
    await user.click(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens the Save as path box from the menu", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ExportMenu doc={doc("# Raft", "Raft")} onSaved={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Export ▾" }));
    await user.click(screen.getByRole("menuitem", { name: "Save as…" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Save as path")).toHaveValue("~/Documents/raft.md");
  });

  it("copies Jira wiki markup to the clipboard", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { value: { write }, configurable: true });
    vi.stubGlobal("ClipboardItem", class {
      items: Record<string, Blob>;
      constructor(items: Record<string, Blob>) {
        this.items = items;
      }
    });
    renderWithTheme(<ExportMenu doc={doc("# Title\n\n**x**", "Title")} onSaved={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Export ▾" }));
    await user.click(screen.getByRole("menuitem", { name: "Copy Jira / Confluence wiki markup" }));
    const blob: Blob = write.mock.calls[0][0][0].items["text/plain"];
    expect(await blob.text()).toBe("h1. Title\n\n*x*\n");
    expect(await screen.findByRole("status")).toHaveTextContent("Copied to clipboard");
    vi.unstubAllGlobals();
  });
});
