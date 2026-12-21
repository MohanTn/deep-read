import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import ExportMenu from "./page";

describe("ExportMenu", () => {
  it("lists every export format", async () => {
    renderWithTheme(<ExportMenu markdown="# T" title="T" />);
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(screen.getAllByRole("menuitem")).toHaveLength(5);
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
    renderWithTheme(<ExportMenu markdown={"# Title\n\n**x**"} title="Title" />);
    await user.click(screen.getByRole("button", { name: "Export" }));
    await user.click(screen.getByRole("menuitem", { name: "Copy Jira / Confluence wiki markup" }));
    const blob: Blob = write.mock.calls[0][0][0].items["text/plain"];
    expect(await blob.text()).toBe("h1. Title\n\n*x*\n");
    expect(await screen.findByRole("status")).toHaveTextContent("Copied to clipboard");
    vi.unstubAllGlobals();
  });
});
