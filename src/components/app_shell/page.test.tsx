import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "styled-components";
import { api } from "../../lib/api";
import { theme } from "../../theme";
import { renderWithTheme } from "../../test-utils";
import AppShell from "./page";

describe("AppShell", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude", model: "opus", research: true, version: "1.2.0" });
    vi.spyOn(api, "listDocs").mockResolvedValue([
      { id: "a1", title: "Raft", updatedAt: "2026-01-02T00:00:00Z" },
      { id: "b2", title: "TCP", updatedAt: "2026-01-01T00:00:00Z" },
    ]);
  });
  afterEach(() => vi.restoreAllMocks());

  it("shows agent, model, recent documents and page tools around the content", async () => {
    renderWithTheme(
      <AppShell currentDocId="b2" tools={<p>tools here</p>}>
        <p>content</p>
      </AppShell>,
    );
    const panel = screen.getByRole("complementary", { name: "Control panel" });
    expect(await screen.findByText("opus")).toBeInTheDocument();
    expect(panel).toHaveTextContent("claude");
    expect(panel).toHaveTextContent("Active");
    expect(panel).toHaveTextContent("v1.2.0");
    expect(screen.getByRole("link", { name: "TCP" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Raft" })).toHaveAttribute("href", "#/doc/a1");
    expect(panel).toHaveTextContent("tools here");
    // Order: Agent & Model, then page tools, then Recent Documents last.
    const text = panel.textContent ?? "";
    expect(text.indexOf("Agent & Model")).toBeLessThan(text.indexOf("tools here"));
    expect(text.indexOf("tools here")).toBeLessThan(text.indexOf("Recent Documents"));
    expect(screen.getByText("content")).toBeInTheDocument();
  });

  it("starts in dark mode and switches to light mode, remembering the choice", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell>{null}</AppShell>);
    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("deep-read:theme")).toBe("light");
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("falls back to the CLI default model label", async () => {
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "pi", model: "" });
    renderWithTheme(<AppShell>{null}</AppShell>);
    expect(await screen.findByText("CLI default")).toBeInTheDocument();
  });

  it("collapses and re-expands the control panel, remembering it", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell>{null}</AppShell>);
    const panel = screen.getByRole("complementary", { name: "Control panel" });
    await user.click(screen.getByRole("button", { name: "Hide control panel" }));
    expect(panel).toHaveAttribute("inert");
    expect(JSON.parse(localStorage.getItem("deep-read:layout") ?? "{}")).toMatchObject({ leftCollapsed: true });
    await user.click(screen.getByRole("button", { name: "Show control panel" }));
    expect(panel).not.toHaveAttribute("inert");
  });

  it("resizes the control panel from its border", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell>{null}</AppShell>);
    const grip = screen.getByRole("separator", { name: "Resize control panel" });
    grip.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(grip).toHaveAttribute("aria-valuenow", "320");
    expect(JSON.parse(localStorage.getItem("deep-read:layout") ?? "{}")).toMatchObject({ leftWidth: 320 });
  });

  it("docks side content on the right and re-opens a collapsed panel for new content", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithTheme(
      <AppShell side={<p>answer one</p>} sideKey="one">
        <p>content</p>
      </AppShell>,
    );
    const side = screen.getByRole("complementary", { name: "Assistant panel" });
    expect(side).toHaveTextContent("answer one");
    expect(screen.getByText("content")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide assistant panel" }));
    expect(side).toHaveAttribute("inert");
    // Collapsed content stays mounted, so a streaming answer keeps going.
    expect(side).toHaveTextContent("answer one");

    rerender(
      <ThemeProvider theme={theme}>
        <AppShell side={<p>answer two</p>} sideKey="two">
          <p>content</p>
        </AppShell>
      </ThemeProvider>,
    );
    expect(screen.getByRole("complementary", { name: "Assistant panel" })).not.toHaveAttribute("inert");
  });

  it("has no right column without side content", () => {
    renderWithTheme(<AppShell>{null}</AppShell>);
    expect(screen.queryByRole("complementary", { name: "Assistant panel" })).toBeNull();
    expect(screen.queryByRole("separator", { name: "Resize assistant panel" })).toBeNull();
  });

  it("shows offline when the server does not answer", async () => {
    vi.spyOn(api, "health").mockRejectedValue(new Error("down"));
    renderWithTheme(<AppShell>{null}</AppShell>);
    expect(await screen.findByText("Not connected")).toBeInTheDocument();
    expect(screen.getByText("Offline")).toBeInTheDocument();
  });
});
