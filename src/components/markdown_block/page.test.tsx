import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { splitBlocks } from "../../lib/blocks";
import { renderWithTheme } from "../../test-utils";
import MarkdownBlock from "./page";

const blockOf = (md: string) => splitBlocks(md)[0];

describe("MarkdownBlock", () => {
  it("renders markdown as HTML", () => {
    renderWithTheme(<MarkdownBlock block={blockOf("## Hello **world**")} />);
    expect(screen.getByRole("heading", { name: "Hello world" })).toBeInTheDocument();
  });

  it("renders mermaid fences as a diagram", async () => {
    renderWithTheme(<MarkdownBlock block={blockOf("```mermaid\ngraph TD; A-->B\n```")} />);
    const figure = await screen.findByRole("img");
    await vi.waitFor(() => expect(figure.querySelector("svg")).not.toBeNull());
  });

  it("opens a rendered mermaid diagram in the zoomable popup", async () => {
    const user = userEvent.setup();
    renderWithTheme(<MarkdownBlock block={blockOf("```mermaid\ngraph TD; A-->B\n```")} />);
    await user.click(await screen.findByRole("button", { name: "Open diagram in a zoomable view" }));
    const dialog = screen.getByRole("dialog", { name: "Diagram viewer" });
    expect(dialog.querySelector("svg")).not.toBeNull();
  });

  it("renders drawio fences in the diagrams.net viewer", () => {
    renderWithTheme(<MarkdownBlock block={blockOf("```drawio\n<mxfile></mxfile>\n```")} />);
    expect(screen.getByTitle("draw.io diagram")).toHaveAttribute("src", expect.stringContaining("viewer.diagrams.net"));
  });
});
