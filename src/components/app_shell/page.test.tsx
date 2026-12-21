import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "styled-components";
import { api } from "../../lib/api";
import { theme } from "../../theme";
import { renderWithTheme } from "../../test-utils";
import AppShell from "./page";

const title = <span>Orders API</span>;

describe("AppShell", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude", model: "opus", version: "1.2.0" });
    vi.spyOn(api, "listTemplates").mockResolvedValue([{ id: "prd", name: "Technical PRD", short: "PRD", description: "" }]);
    vi.spyOn(api, "listDocs").mockResolvedValue([
      { id: "a1", title: "Raft", updatedAt: "2026-01-02T00:00:00Z" },
      { id: "b2", title: "Orders API", updatedAt: "2026-01-01T00:00:00Z", template: "prd" },
    ]);
  });
  afterEach(() => vi.restoreAllMocks());

  it("puts a full-width header above the sidebar, page and chat", async () => {
    renderWithTheme(
      <AppShell title={title} actions={<button type="button">Undo</button>} chat={<p>chat here</p>}>
        <p>content</p>
      </AppShell>,
    );
    const header = screen.getByRole("banner");
    expect(header.parentElement).toBe(screen.getByRole("main").parentElement);
    expect(within(header).getByText("Deep Read")).toBeInTheDocument();
    expect(within(header).getByText("Orders API")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "New…" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Chat" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("content");
    expect(screen.getByRole("complementary", { name: "Chat" })).toHaveTextContent("chat here");
  });

  it("lists documents with template tags, then page tools, then the agent", async () => {
    renderWithTheme(
      <AppShell currentDocId="b2" title={title} tools={<p>tools here</p>}>
        <p>content</p>
      </AppShell>,
    );
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(await within(sidebar).findByText("opus")).toBeInTheDocument();
    expect(sidebar).toHaveTextContent("claude");
    expect(sidebar).toHaveTextContent("1.2.0");
    const current = within(sidebar).getByRole("link", { name: /Orders API/ });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(await within(current).findByText("PRD")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Raft" })).toHaveAttribute("href", "#/doc/a1");
    const text = sidebar.textContent ?? "";
    expect(text.indexOf("Documents")).toBeLessThan(text.indexOf("tools here"));
    expect(text.indexOf("tools here")).toBeLessThan(text.indexOf("Agent"));
  });

  it("starts in dark mode and switches to light mode, remembering the choice", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("deep-read:theme")).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveTextContent("☀");
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("falls back to the CLI default model label and shows offline without a server", async () => {
    vi.spyOn(api, "health").mockResolvedValueOnce({ ok: true, agent: "pi", model: "" });
    const { unmount } = renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    expect(await screen.findByText("CLI default")).toBeInTheDocument();
    unmount();
    vi.spyOn(api, "health").mockRejectedValue(new Error("down"));
    renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    expect(await screen.findByText("Not connected")).toBeInTheDocument();
  });

  it("hides and shows the sidebar from the header and with Ctrl+B, remembering it", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    await user.click(screen.getByRole("button", { name: "Hide sidebar (Ctrl+B)" }));
    expect(screen.queryByRole("complementary", { name: "Sidebar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Show sidebar (Ctrl+B)" })).toHaveTextContent("▶");
    expect(JSON.parse(localStorage.getItem("deep-read:layout") ?? "{}")).toMatchObject({ leftCollapsed: true });
    await user.keyboard("{Control>}b{/Control}");
    expect(screen.getByRole("complementary", { name: "Sidebar" })).toBeInTheDocument();
  });

  it("resizes the sidebar from its border", async () => {
    const user = userEvent.setup();
    renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    const grip = screen.getByRole("separator", { name: "Drag to resize the sidebar" });
    expect(grip).toHaveAttribute("aria-valuenow", "220");
    grip.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(grip).toHaveAttribute("aria-valuenow", "252");
    expect(JSON.parse(localStorage.getItem("deep-read:layout") ?? "{}")).toMatchObject({ leftWidth: 252 });
  });

  it("hides the chat without unmounting it, and a new chat key shows it again", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithTheme(
      <AppShell title={title} chat={<p>answer one</p>} chatKey="1">
        <p>content</p>
      </AppShell>,
    );
    const chat = screen.getByRole("complementary", { name: "Chat" });
    await user.click(screen.getByRole("button", { name: "Hide ▸" }));
    expect(chat).not.toBeVisible();
    // Hidden content stays mounted, so a streaming answer keeps going.
    expect(chat).toHaveTextContent("answer one");
    expect(screen.queryByRole("separator", { name: "Drag to resize the chat" })).toBeNull();
    await user.keyboard("{Control>}j{/Control}");
    expect(chat).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Chat" }));
    expect(chat).not.toBeVisible();

    rerender(
      <ThemeProvider theme={theme}>
        <AppShell title={title} chat={<p>answer two</p>} chatKey="2">
          <p>content</p>
        </AppShell>
      </ThemeProvider>,
    );
    expect(screen.getByRole("complementary", { name: "Chat" })).toBeVisible();
  });

  it("has no chat column or Chat button without chat content", () => {
    renderWithTheme(<AppShell title={title}>{null}</AppShell>);
    expect(screen.queryByRole("complementary", { name: "Chat" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Chat" })).toBeNull();
    expect(screen.queryByRole("separator", { name: "Drag to resize the chat" })).toBeNull();
  });
});
