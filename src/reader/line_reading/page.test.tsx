import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import DocumentView from "../document_view/page";

const doc: Doc = {
  id: "abc",
  title: "Networking",
  markdown: "# Networking\n\nTCP uses a sliding window.\n\nUDP does not.\n",
  versions: [],
  updatedAt: "2026-01-01T00:00:00Z",
};

/** Fake layout, jsdom has none: the paragraph wraps after "a", so it has two rows. */
const WORD_TOPS: Record<string, number> = { Networking: 0, TCP: 40, uses: 40, a: 40, sliding: 64, "window.": 64, UDP: 110, does: 110, "not.": 110 };

const KEYS_HINT = /Line reading on/;

describe("Line reading mode", () => {
  beforeEach(() => {
    localStorage.clear();
    Range.prototype.getClientRects = function (this: Range) {
      const top = WORD_TOPS[this.toString()];
      return (top === undefined ? [] : [{ top, bottom: top + 20, left: 0, right: 40, width: 40, height: 20, x: 0, y: top }]) as unknown as DOMRectList;
    };
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude", model: "" });
    vi.spyOn(api, "listDocs").mockResolvedValue([{ id: "abc", title: "Networking", updatedAt: doc.updatedAt }]);
    vi.spyOn(api, "listTemplates").mockResolvedValue([]);
    vi.spyOn(api, "listChats").mockResolvedValue([]);
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
  });
  afterEach(() => {
    delete (Range.prototype as Partial<Range>).getClientRects;
    vi.restoreAllMocks();
  });

  async function open() {
    const user = userEvent.setup();
    renderWithTheme(<DocumentView docId="abc" />);
    await screen.findByText("TCP uses a sliding window.");
    return user;
  }

  it("moves one line at a time with the arrow keys and stops at both ends", async () => {
    const user = await open();
    await user.keyboard("{Shift>}R{/Shift}");
    expect(await screen.findByText(KEYS_HINT)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Line reading" })).toHaveAttribute("aria-pressed", "true");

    // The page, the enlarged copy and the spoken announcement: three of the focused sentence.
    // The sentence wraps over two rows but is one stop, so one key press finishes it.
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByText("TCP uses a sliding window.")).toHaveLength(3);
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByText("UDP does not.")).toHaveLength(3);
    await user.keyboard("{ArrowUp}");
    expect(screen.getAllByText("TCP uses a sliding window.")).toHaveLength(3);

    await user.keyboard("{End}");
    expect(screen.getAllByText("UDP does not.")).toHaveLength(3);
    await user.keyboard("{ArrowDown}");
    expect(within(screen.getByRole("status")).getByText("End of document")).toBeInTheDocument();
    expect(screen.getAllByText("UDP does not.")).toHaveLength(3);

    await user.keyboard("{Home}");
    expect(screen.queryByText("UDP does not.", { selector: "p[class]" })).toBeNull();
    expect(screen.getAllByText("Networking").length).toBeGreaterThan(1);
  });

  it("leaves with Esc and Shift+R, and the toolbar button toggles it", async () => {
    const user = await open();
    const button = screen.getByRole("button", { name: "Line reading" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByText("Line reading off")).toBeInTheDocument();
    expect(screen.getAllByText("TCP uses a sliding window.")).toHaveLength(1);

    await user.keyboard("{Shift>}R{/Shift}");
    expect(button).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Shift>}R{/Shift}");
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("ignores the shortcut while typing in a field", async () => {
    const user = await open();
    const field = screen.getByLabelText("Your question");
    await user.click(field);
    await user.keyboard("{Shift>}R{/Shift}");
    expect(field).toHaveValue("R");
    expect(screen.queryByText(KEYS_HINT)).toBeNull();
    expect(screen.getByRole("button", { name: "Line reading" })).toHaveAttribute("aria-pressed", "false");
  });

  it("changes the magnification in 0.2 steps within 1.4 to 3.0 and remembers it", async () => {
    localStorage.setItem("deep-read:reading", JSON.stringify({ version: 1, magnification: 2.2 }));
    const user = await open();
    await user.keyboard("{Shift>}R{/Shift}");
    await user.keyboard("-");
    expect(JSON.parse(localStorage.getItem("deep-read:reading")!)).toEqual({ version: 1, magnification: 2 });
    for (let i = 0; i < 5; i++) await user.keyboard("-");
    expect(JSON.parse(localStorage.getItem("deep-read:reading")!).magnification).toBe(1.4);
    for (let i = 0; i < 9; i++) await user.keyboard("+");
    expect(JSON.parse(localStorage.getItem("deep-read:reading")!).magnification).toBe(3);
  });

  it("uses 1.8x when the saved value is unusable", async () => {
    localStorage.setItem("deep-read:reading", JSON.stringify({ version: 1, magnification: 9 }));
    const user = await open();
    await user.keyboard("{Shift>}R{/Shift}");
    await user.keyboard("+");
    expect(JSON.parse(localStorage.getItem("deep-read:reading")!).magnification).toBe(2);
  });

  it("says there is nothing to read when the page has no lines", async () => {
    Range.prototype.getClientRects = function () {
      return [] as unknown as DOMRectList;
    };
    const user = await open();
    await user.keyboard("{Shift>}R{/Shift}");
    expect(await screen.findByText("Nothing to read here")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Line reading" })).toHaveAttribute("aria-pressed", "false"));
  });

  it("reads a three sentence paragraph and a whole list in one press each, without touching the page", async () => {
    Object.assign(WORD_TOPS, { "First.": 40, "Second.": 64, "Third.": 88, Alpha: 130, Beta: 160, Gamma: 190 });
    vi.spyOn(api, "getDoc").mockResolvedValue({ ...doc, markdown: "# Networking\n\nFirst. Second. Third.\n\n- Alpha\n- Beta\n- Gamma\n" });
    const user = userEvent.setup();
    renderWithTheme(<DocumentView docId="abc" />);
    const paragraph = await screen.findByText("First. Second. Third.");
    const article = paragraph.closest("article")!;
    const before = [article.getAttribute("style"), article.className];

    await user.keyboard("{Shift>}R{/Shift}");
    expect(article.getAttribute("style")).toBe(before[0]);
    const enlarged = () => document.querySelector<HTMLElement>("[inert]")!;
    await user.keyboard("{ArrowDown}");
    expect(enlarged()).toHaveTextContent("First. Second. Third.");
    await user.keyboard("{ArrowDown}");
    expect([...enlarged().querySelectorAll("ul > li")].map((li) => li.textContent)).toEqual(["Alpha", "Beta", "Gamma"]);
    await user.keyboard("{ArrowUp}");
    expect(enlarged()).toHaveTextContent("First. Second. Third.");
    await user.keyboard("{Escape}");
    expect([article.getAttribute("style"), article.className]).toEqual(before);
  });
});
