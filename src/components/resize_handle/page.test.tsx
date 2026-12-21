import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import ResizeHandle from "./page";

function renderHandle(side: "left" | "right", collapsed = false) {
  const onResize = vi.fn();
  const onToggle = vi.fn();
  renderWithTheme(
    <ResizeHandle
      side={side}
      width={300}
      min={200}
      max={400}
      collapsed={collapsed}
      resizeLabel="Resize"
      toggleLabel={collapsed ? "Show" : "Hide"}
      onResize={onResize}
      onToggle={onToggle}
    />,
  );
  return { onResize, onToggle };
}

describe("ResizeHandle", () => {
  it("renders a focusable separator with its current width and a collapse button", () => {
    renderHandle("left");
    const grip = screen.getByRole("separator", { name: "Resize" });
    expect(grip).toHaveAttribute("aria-valuenow", "300");
    expect(screen.getByRole("button", { name: "Hide" })).toHaveAttribute("aria-expanded", "true");
  });

  it("resizes with arrow keys, growing toward the page and clamping to the limits", async () => {
    const user = userEvent.setup();
    const left = renderHandle("left");
    screen.getByRole("separator").focus();
    await user.keyboard("{ArrowRight}");
    expect(left.onResize).toHaveBeenLastCalledWith(316);
    await user.keyboard("{End}");
    expect(left.onResize).toHaveBeenLastCalledWith(400);
    await user.keyboard("{Enter}");
    expect(left.onToggle).toHaveBeenCalled();
  });

  it("resizes a right panel by dragging left", () => {
    const right = renderHandle("right");
    const grip = screen.getByRole("separator");
    fireEvent.pointerDown(grip, { clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 450, pointerId: 1 });
    expect(right.onResize).toHaveBeenLastCalledWith(350);
    fireEvent.pointerMove(grip, { clientX: 100, pointerId: 1 });
    expect(right.onResize).toHaveBeenLastCalledWith(400);
    fireEvent.pointerUp(grip, { pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 0, pointerId: 1 });
    expect(right.onResize).toHaveBeenCalledTimes(2);
  });

  it("only offers the expand button while collapsed", async () => {
    const user = userEvent.setup();
    const h = renderHandle("right", true);
    expect(screen.queryByRole("separator")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show" }));
    expect(h.onToggle).toHaveBeenCalled();
  });
});
