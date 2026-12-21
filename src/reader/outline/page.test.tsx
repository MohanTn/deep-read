import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { splitBlocks } from "../../lib/blocks";
import { headingsOf, hiddenBlocks } from "../../lib/sections";
import { renderWithTheme } from "../../test-utils";
import Outline from "./page";

const headings = headingsOf(splitBlocks(["# Title", "## Alpha", "a", "### Deep", "d", "## Beta", "b"].join("\n\n")));

function renderOutline(collapsed: Set<string> = new Set()) {
  const handlers = { onToggle: vi.fn(), onJump: vi.fn(), onCollapseAll: vi.fn(), onExpandAll: vi.fn() };
  renderWithTheme(<Outline headings={headings} collapsed={collapsed} hidden={hiddenBlocks(headings, collapsed)} {...handlers} />);
  return handlers;
}

describe("Outline", () => {
  it("lists every heading as a mini map entry", () => {
    renderOutline();
    const nav = screen.getByRole("navigation", { name: "Outline" });
    const entries = within(nav).getAllByRole("button").filter((b) => !b.hasAttribute("aria-expanded"));
    expect(entries.map((b) => b.textContent)).toEqual(["Title", "Alpha", "Deep", "Beta"]);
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Expand all" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Outline" })).toBeInTheDocument();
  });

  it("jumps, toggles sections and collapses or expands all", async () => {
    const user = userEvent.setup();
    const h = renderOutline();
    await user.click(screen.getByRole("button", { name: "Beta" }));
    expect(h.onJump).toHaveBeenCalledWith(expect.objectContaining({ text: "Beta" }));
    await user.click(screen.getByRole("button", { name: "Collapse section: Alpha" }));
    expect(h.onToggle).toHaveBeenCalledWith("## Alpha");
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(h.onCollapseAll).toHaveBeenCalled();
  });

  it("hides headings inside a collapsed section and marks it collapsed", async () => {
    const user = userEvent.setup();
    const h = renderOutline(new Set(["## Alpha"]));
    expect(screen.queryByRole("button", { name: "Deep" })).toBeNull();
    expect(screen.getByRole("button", { name: "Expand section: Alpha" })).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(h.onExpandAll).toHaveBeenCalled();
  });
});
