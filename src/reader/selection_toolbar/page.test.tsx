import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import SelectionToolbar from "./page";

describe("SelectionToolbar", () => {
  it("renders both actions and fires the right callback", async () => {
    const onAsk = vi.fn();
    const onSimplify = vi.fn();
    renderWithTheme(<SelectionToolbar top={10} left={20} onAsk={onAsk} onSimplify={onSimplify} />);
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Simplify" }));
    expect(onSimplify).toHaveBeenCalled();
    expect(onAsk).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Fact-check" })).toBeNull();
  });

  it("offers fact-checking the selection when enabled", async () => {
    const onFactCheck = vi.fn();
    renderWithTheme(<SelectionToolbar top={0} left={0} onAsk={vi.fn()} onSimplify={vi.fn()} onFactCheck={onFactCheck} />);
    await userEvent.click(screen.getByRole("button", { name: "Fact-check" }));
    expect(onFactCheck).toHaveBeenCalled();
  });
});
