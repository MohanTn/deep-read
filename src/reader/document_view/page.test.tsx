import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type Doc } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import DocumentView from "./page";

const doc: Doc = {
  id: "abc",
  title: "Networking",
  markdown: "# Networking\n\nTCP uses a sliding window.\n\nUDP does not.\n",
  versions: [],
  updatedAt: "2026-01-01T00:00:00Z",
};

function selectText(node: Node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const sel = window.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(range);
}

describe("DocumentView", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(api, "health").mockResolvedValue({ ok: true, agent: "claude", model: "" });
    vi.spyOn(api, "listDocs").mockResolvedValue([{ id: "abc", title: "Networking", updatedAt: doc.updatedAt }]);
    vi.spyOn(api, "listTemplates").mockResolvedValue([{ id: "prd", name: "Technical PRD", short: "PRD", description: "" }]);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders the document blocks", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    renderWithTheme(<DocumentView docId="abc" />);
    expect(await screen.findByText("TCP uses a sliding window.")).toBeInTheDocument();
    expect(within(screen.getByRole("article")).getByRole("heading", { name: "Networking" })).toBeInTheDocument();
  });

  it("opens a selection chat in the docked chat and merges the rewrite into that block", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    vi.spyOn(api, "ask").mockImplementation(async (body) => (body.mode === "merge" ? "TCP uses a **sliding window** (a credit system)." : "Credits."));
    const save = vi.spyOn(api, "saveDoc").mockImplementation(async (_id, markdown) => ({ ...doc, markdown, versions: [doc.markdown] }));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const para = await screen.findByText("TCP uses a sliding window.");
    selectText(para);
    fireEvent.mouseUp(para);
    await act(() => vi.advanceTimersByTimeAsync(1));

    await user.click(screen.getByRole("button", { name: "Ask" }));
    const chat = screen.getByRole("complementary", { name: "Chat" });
    const tab = within(chat).getByRole("tab", { name: "Networking · TCP uses a sliding…" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = within(chat).getAllByRole("tabpanel").find((p) => !p.hidden)!;
    expect(panel).toHaveTextContent("Scope: selection in Networking");
    expect(within(screen.getByRole("main")).getByText("UDP does not.")).toBeVisible();
    await user.type(within(panel).getByLabelText("Your question"), "What window?{Enter}");
    await screen.findByText("Credits.");
    await user.click(within(panel).getByRole("button", { name: "Merge into passage" }));
    await user.click(await screen.findByRole("button", { name: "Accept rewrite" }));

    expect(save).toHaveBeenCalledWith(
      "abc",
      "# Networking\n\nTCP uses a **sliding window** (a credit system).\n\nUDP does not.\n",
    );
    // The selection chat closes and the chat falls back to the whole document.
    expect(within(chat).getAllByRole("tab")).toHaveLength(1);
    expect(within(chat).getByRole("tab", { name: "Whole document" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
  });

  it("highlights exactly the selected text while its chat is open", async () => {
    const registry = new Map<string, { ranges: Range[] }>();
    vi.stubGlobal("CSS", { highlights: registry });
    vi.stubGlobal("Highlight", class {
      ranges: Range[];
      constructor(...ranges: Range[]) {
        this.ranges = ranges;
      }
    });
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const para = await screen.findByText("TCP uses a sliding window.");
    const range = document.createRange();
    range.setStart(para.firstChild!, 4);
    range.setEnd(para.firstChild!, 25);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    fireEvent.mouseUp(para);
    await act(() => vi.advanceTimersByTimeAsync(1));
    await user.click(screen.getByRole("button", { name: "Ask" }));
    expect(registry.get("dr-selection")?.ranges[0].toString()).toBe("uses a sliding window");

    await user.click(screen.getByRole("button", { name: "Close this chat, back to the whole document" }));
    expect(registry.has("dr-selection")).toBe(false);
    vi.unstubAllGlobals();
  });

  it("collapses and expands sections from the heading, the outline and collapse all", async () => {
    const sectioned: Doc = {
      ...doc,
      markdown: "# Networking\n\nIntro.\n\n## TCP\n\nTCP uses a sliding window.\n\n## UDP\n\nUDP does not.\n",
    };
    vi.spyOn(api, "getDoc").mockResolvedValue(sectioned);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);
    const article = await screen.findByRole("article");

    await user.click(within(article).getByRole("button", { name: "Collapse section: TCP" }));
    expect(screen.queryByText("TCP uses a sliding window.")).toBeNull();
    expect(screen.getByText("UDP does not.")).toBeInTheDocument();

    const outline = screen.getByRole("navigation", { name: "Outline" });
    await user.click(within(outline).getByRole("button", { name: "Expand section: TCP" }));
    expect(screen.getByText("TCP uses a sliding window.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText("TCP uses a sliding window.")).toBeNull();
    expect(screen.queryByText("UDP does not.")).toBeNull();
    expect(screen.getByText("Intro.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.getByText("UDP does not.")).toBeInTheDocument();
  });

  it("shows the title, file path and template in the header and applies accepted deep research", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue({ ...doc, filePath: "/tmp/networking.md", template: "prd" });
    const researched = "# Networking\n\nTCP uses a sliding window [[1]](https://a.example).\n\n## References\n\n1. [A](https://a.example)\n";
    vi.spyOn(api, "ask").mockResolvedValue(`<document>\n${researched}</document>\n<changes>\n- Cited TCP\n</changes>`);
    const save = vi.spyOn(api, "saveDoc").mockImplementation(async (_id, markdown) => ({ ...doc, markdown, versions: [doc.markdown] }));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const header = screen.getByRole("banner");
    expect(await within(header).findByTitle("/tmp/networking.md")).toHaveTextContent("Networking");
    expect(await within(header).findByText("Technical PRD")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Deep research" }));
    expect(await screen.findByText(/Deep research finished\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Accept" }));
    expect(save).toHaveBeenCalledWith("abc", researched, []);
    expect(screen.queryByText(/Deep research finished\./)).toBeNull();
    expect(within(screen.getByRole("article")).getByRole("heading", { name: "References" })).toBeInTheDocument();
  });

  it("fact-checks only the selected passage and stores its verdicts", async () => {
    vi.spyOn(api, "getDoc").mockResolvedValue(doc);
    const sources = [{ n: 1, title: "RFC 768", url: "https://b.example/udp", site: "IETF" }];
    const claims = [{ text: "UDP does not retransmit lost packets", verdict: "supported", url: "https://b.example/udp", quote: "no retransmission" }];
    const reply = [
      "<document>\nUDP does not retransmit lost packets [[1]](https://b.example/udp).\n</document>",
      `<sources>\n${JSON.stringify(sources)}\n</sources>`,
      `<claims>\n${JSON.stringify(claims)}\n</claims>`,
      "<changes>\n- Made the UDP claim specific\n</changes>",
    ].join("\n");
    const ask = vi.spyOn(api, "ask").mockResolvedValue(reply);
    const save = vi
      .spyOn(api, "saveDoc")
      .mockImplementation(async (_id, markdown, saved) => ({ ...doc, markdown, claims: saved, versions: [doc.markdown] }));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const para = await screen.findByText("UDP does not.");
    selectText(para);
    fireEvent.mouseUp(para);
    await act(() => vi.advanceTimersByTimeAsync(1));
    await user.click(screen.getByRole("button", { name: "Fact-check" }));

    expect(ask.mock.calls[0][0]).toEqual({ mode: "research", document: doc.markdown, passage: "UDP does not." });
    expect(await screen.findByText(/Fact-check finished\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Accept" }));
    expect(save).toHaveBeenCalledWith(
      "abc",
      "# Networking\n\nTCP uses a sliding window.\n\nUDP does not retransmit lost packets [[1]](https://b.example/udp).\n\n## References\n\n1. [RFC 768](https://b.example/udp), IETF\n",
      claims,
    );
    expect(screen.getByLabelText("Research")).toHaveTextContent("Supported1");
  });

  it("highlights claim verdicts, opens evidence on click and previews citations on hover", async () => {
    const registry = new Map<string, unknown>();
    class FakeHighlight {
      ranges: Range[];
      constructor(...ranges: Range[]) {
        this.ranges = ranges;
      }
    }
    vi.stubGlobal("CSS", { highlights: registry });
    vi.stubGlobal("Highlight", FakeHighlight);
    const rect = { left: 0, right: 500, top: 0, bottom: 500, width: 500, height: 500, x: 0, y: 0 };
    Range.prototype.getClientRects = () => [rect] as unknown as DOMRectList;
    vi.spyOn(api, "getDoc").mockResolvedValue({
      ...doc,
      markdown: "# Networking\n\nTCP uses a **sliding** window [[1]](https://a.example/tcp).\n\n## References\n\n1. [TCP spec](https://a.example/tcp), IETF\n",
      claims: [
        { text: "TCP uses a sliding window", verdict: "contradicted", url: "https://a.example/tcp", quote: "TCP uses a sliding window", note: "Was wrong." },
        { text: "Not on the page", verdict: "supported" },
      ],
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<DocumentView docId="abc" />);

    const link = await screen.findByRole("link", { name: "[1]" });
    await waitFor(() => expect(registry.has("dr-contradicted")).toBe(true));
    expect((registry.get("dr-contradicted") as FakeHighlight).ranges[0].toString()).toBe("TCP uses a sliding window");
    expect((registry.get("dr-supported") as FakeHighlight).ranges).toHaveLength(0);
    expect(screen.getByLabelText("Research")).toHaveTextContent("Corrected1");

    fireEvent.mouseOver(link);
    const hover = screen.getByRole("dialog", { name: "Evidence" });
    expect(hover).toHaveTextContent("[1]");
    expect(within(hover).getByRole("link", { name: "TCP spec" })).toHaveAttribute("href", "https://a.example/tcp");
    fireEvent.mouseOut(link);
    await act(() => vi.advanceTimersByTimeAsync(250));
    expect(screen.queryByRole("dialog", { name: "Evidence" })).toBeNull();

    fireEvent.click(screen.getByText("sliding"), { clientX: 10, clientY: 10 });
    const card = screen.getByRole("dialog", { name: "Evidence" });
    expect(card).toHaveTextContent("Corrected");
    expect(card).toHaveTextContent("Was wrong.");

    await user.click(screen.getByLabelText("Highlight verdicts"));
    expect(registry.has("dr-contradicted")).toBe(false);
    delete (Range.prototype as Partial<Range>).getClientRects;
    vi.unstubAllGlobals();
  });

  it("shows not found for a missing document", async () => {
    vi.spyOn(api, "getDoc").mockRejectedValue(new Error("404"));
    renderWithTheme(<DocumentView docId="nope" />);
    expect(await screen.findByText("Document not found.")).toBeInTheDocument();
  });
});
