import { renderHook, act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import TextSettings from "./page";
import { useTextSettings } from "./useTextSettings";

function Harness() {
  return <TextSettings settings={useTextSettings()} />;
}

describe("TextSettings", () => {
  beforeEach(() => localStorage.clear());

  it("renders zoom controls at 100%", () => {
    renderWithTheme(<Harness />);
    expect(screen.getByRole("button", { name: "Reset text size" })).toHaveTextContent("100%");
    expect(screen.getByRole("combobox", { name: "Text font" })).toHaveValue("ui");
  });

  it("zooms in, out and resets", async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    const level = screen.getByRole("button", { name: "Reset text size" });
    await user.click(screen.getByRole("button", { name: "Increase text size" }));
    await user.click(screen.getByRole("button", { name: "Increase text size" }));
    expect(level).toHaveTextContent("120%");
    await user.click(screen.getByRole("button", { name: "Decrease text size" }));
    expect(level).toHaveTextContent("110%");
    await user.click(level);
    expect(level).toHaveTextContent("100%");
  });

  it("changes and persists the font", async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Text font" }), "Serif");
    expect(screen.getByRole("combobox", { name: "Text font" })).toHaveValue("body");
    expect(JSON.parse(localStorage.getItem("deep-read:text") ?? "{}")).toEqual({ scale: 1, font: "body", chatScale: 1 });
  });

  it("lists the fonts with sans-serif first and shows A− and A+", () => {
    renderWithTheme(<Harness />);
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Sans-serif", "Serif", "Book", "Monospace"]);
    expect(screen.getByRole("button", { name: "Decrease text size" })).toHaveTextContent("A−");
    expect(screen.getByRole("button", { name: "Increase text size" })).toHaveTextContent("A+");
  });
});

describe("useTextSettings", () => {
  beforeEach(() => localStorage.clear());

  it("clamps zoom and disables past the limit", () => {
    localStorage.setItem("deep-read:text", JSON.stringify({ scale: 5, font: "bogus" }));
    const { result } = renderHook(() => useTextSettings());
    expect(result.current.scale).toBe(2);
    expect(result.current.font).toBe("ui");
    expect(result.current.canZoomIn).toBe(false);
    act(() => result.current.zoomOut());
    expect(result.current.scale).toBe(1.9);
  });
});
