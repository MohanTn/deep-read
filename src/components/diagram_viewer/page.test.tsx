import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import DiagramViewer from "./page";
import { zoomAt } from "./useDiagramViewer";

const renderViewer = (zoomable?: boolean) =>
  renderWithTheme(
    <DiagramViewer zoomable={zoomable} expanded={<p>big diagram</p>}>
      <p>small diagram</p>
    </DiagramViewer>,
  );

describe("DiagramViewer", () => {
  it("renders the inline diagram with an expand button and no popup", () => {
    renderViewer();
    expect(screen.getByText("small diagram")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open diagram in a zoomable view" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("hides the expand button until there is something to expand", () => {
    renderWithTheme(<DiagramViewer expanded="">inline</DiagramViewer>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens the popup, zooms in and out, resets, and closes", async () => {
    const user = userEvent.setup();
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Open diagram in a zoomable view" }));
    expect(screen.getByRole("dialog", { name: "Diagram viewer" })).toHaveTextContent("big diagram");
    const level = screen.getByRole("status");
    expect(level).toHaveTextContent("100%");
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(level).toHaveTextContent("125%");
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(level).toHaveTextContent("80%");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(level).toHaveTextContent("100%");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape without letting other Escape handlers see it", async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    window.addEventListener("keydown", outer);
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Open diagram in a zoomable view" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    window.removeEventListener("keydown", outer);
  });

  it("hides zoom controls for content that zooms itself", async () => {
    const user = userEvent.setup();
    renderViewer(false);
    await user.click(screen.getByRole("button", { name: "Open diagram in a zoomable view" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("big diagram");
    expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
  });
});

describe("zoomAt", () => {
  it("keeps the point under the cursor fixed and clamps the scale", () => {
    const next = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 100, 50);
    expect(next).toEqual({ scale: 2, x: -100, y: -50 });
    // The cursor point maps to the same screen position before and after.
    expect(next.x + 2 * ((100 - 0) / 1)).toBe(100);
    expect(zoomAt({ scale: 8, x: 0, y: 0 }, 2).scale).toBe(8);
  });
});
