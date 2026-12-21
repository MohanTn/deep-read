import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import ResizeHandle from "./page";

function renderHandle(side: "left" | "right") {
  const onResize = vi.fn();
  const onToggle = vi.fn();
  renderWithTheme(<ResizeHandle side={side} width={300} min={200} max={400} label="Resize" onResize={onResize} onToggle={onToggle} />);
  return { onResize, onToggle };
}

describe("ResizeHandle", () => {
  it("renders a focusable separator with its current width", () => {
    renderHandle("left");
    const grip = screen.getByRole("separator", { name: "Resize" });
    expect(grip).toHaveAttribute("aria-valuenow", "300");
    expect(grip).toHaveAttribute("tabindex", "0");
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
    expect(grip).toHaveAttribute("data-dragging", "true");
    fireEvent.pointerMove(grip, { clientX: 450, pointerId: 1 });
    expect(right.onResize).toHaveBeenLastCalledWith(350);
    fireEvent.pointerMove(grip, { clientX: 100, pointerId: 1 });
    expect(right.onResize).toHaveBeenLastCalledWith(400);
    fireEvent.pointerUp(grip, { pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 0, pointerId: 1 });
    expect(right.onResize).toHaveBeenCalledTimes(2);
  });
});
