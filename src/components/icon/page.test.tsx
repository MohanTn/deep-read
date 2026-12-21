import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import Icon from "./page";

describe("Icon", () => {
  it("renders a decorative svg of the requested shape", () => {
    const { container } = renderWithTheme(<Icon name="save" size={20} />);
    const svg = container.querySelector("svg[data-icon='save']");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg?.querySelectorAll("path")).toHaveLength(3);
  });

  it("leaves the accessible name and clicks to the control it decorates", async () => {
    const onClick = vi.fn();
    renderWithTheme(
      <button type="button" onClick={onClick}>
        <Icon name="plus" /> Add
      </button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onClick).toHaveBeenCalled();
  });
});
