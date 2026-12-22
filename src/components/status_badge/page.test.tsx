import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import StatusBadge from "./page";

describe("StatusBadge", () => {
  it("names the status in text, not by color alone", () => {
    renderWithTheme(<StatusBadge status="in-review" />);
    expect(screen.getByText("In review")).toBeInTheDocument();
  });

  it("passes clicks to the control around it", async () => {
    const onClick = vi.fn();
    renderWithTheme(
      <button onClick={onClick}>
        <StatusBadge status="done" />
      </button>,
    );
    await userEvent.click(screen.getByText("Done"));
    expect(onClick).toHaveBeenCalled();
  });
});
