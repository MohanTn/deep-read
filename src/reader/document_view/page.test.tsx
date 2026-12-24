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
    vi.spyOn(api, "listChats").mockResolvedValue([]);
    vi.spyOn(api, "saveChat").mockImplementation(async (_docId, session) => session);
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

  describe("selection chats", () => {
    const thread = () => within(within(screen.getByRole("complementary", { name: "Chat" })).getByRole("region"));

    /** Opens the document. Every merge returns the next of `rewrites`. */
    async function open(markdown: string, rewrites: string[] = []) {
      const next = [...rewrites];
      vi.spyOn(api, "getDoc").mockResolvedValue({ ...doc, markdown });
      const ask = vi.spyOn(api, "ask").mockImplementation(async (body) => (body.mode === "merge" ? next.shift()! : `Answer to ${body.question}`));
      const save = vi.spyOn(api, "saveDoc").mockImplementation(async (_id, saved) => ({ ...doc, markdown: saved, versions: [markdown] }));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderWithTheme(<DocumentView docId="abc" />);
      await screen.findByRole("article");

      /** Selects the nth paragraph with this text and clicks a toolbar button. */
      const pick = async (text: string, button: string, nth = 0) => {
        const para = within(screen.getByRole("article")).getAllByText(text)[nth];
        selectText(para);
        fireEvent.mouseUp(para);
        await act(() => vi.advanceTimersByTimeAsync(1));
        await user.click(screen.getByRole("button", { name: button }));
      };
      const question = async (text: string) => {
        await user.type(thread().getByLabelText("Your question"), `${text}{Enter}`);
        await thread().findByText(`Answer to ${text}`);
      };
      const merge = async () => {
        await user.click(thread().getByRole("button", { name: "Merge into passage" }));
        await user.click(await thread().findByRole("button", { name: "Accept rewrite" }));
      };
      const editSource = async (edited: string) => {
        await user.click(screen.getByRole("button", { name: "Edit source" }));
        fireEvent.change(screen.getByRole("textbox", { name: "Edit source" }), { target: { value: edited } });
        await user.click(screen.getByRole("button", { name: "Done" }));
        await waitFor(() => expect(screen.queryByRole("textbox", { name: "Edit source" })).toBeNull());
      };
      return { user, ask, save, pick, question, merge, editSource };
    }

    it("merges a rewrite into its passage, stays open and can merge again", async () => {
      const { ask, save, pick, question, merge } = await open(doc.markdown, ["TCP uses credits.", "TCP uses a credit system."]);
      await pick("TCP uses a sliding window.", "Ask");
      expect(screen.getByRole("region", { name: "selection in Networking" })).toBeVisible();
      await question("What window?");
      await merge();
      expect(save).toHaveBeenLastCalledWith("abc", "# Networking\n\nTCP uses credits.\n\nUDP does not.\n");
      await waitFor(() => expect(thread().queryByRole("button", { name: "Accept rewrite" })).toBeNull());
      expect(thread().getByText("Answer to What window?")).toBeVisible();
      expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
      // The chat is saved with the new passage.
      await waitFor(() => expect(api.saveChat).toHaveBeenLastCalledWith("abc", expect.objectContaining({ scope: expect.objectContaining({ passage: "TCP uses credits.", start: 1 }) })));

      await merge();
      expect(ask.mock.lastCall![0]).toMatchObject({ mode: "merge", passage: "TCP uses credits." });
      expect(save).toHaveBeenLastCalledWith("abc", "# Networking\n\nTCP uses a credit system.\n\nUDP does not.\n");
    });

    it("keeps the first chat listed after an Ask on other text", async () => {
      const { user, pick, question } = await open(doc.markdown);
      await pick("TCP uses a sliding window.", "Ask");
      await question("What window?");
      await pick("UDP does not.", "Ask");
      expect(thread().queryByText("What window?")).toBeNull();
      await user.click(screen.getByRole("button", { name: "Sessions 3" }));
      await user.click(screen.getByRole("button", { name: /^What window\?/ }));
      expect(thread().getByText("Answer to What window?")).toBeVisible();
    });

    it("merges and inserts notes at the right place after text was added above", async () => {
      const { user, save, pick, question, merge, editSource } = await open(doc.markdown, ["UDP never does."]);
      await pick("UDP does not.", "Ask");
      await question("Why?");
      await editSource("# Networking\n\nNew intro.\n\nTCP uses a sliding window.\n\nUDP does not.\n\nThe end.\n");
      await merge();
      expect(save).toHaveBeenLastCalledWith("abc", "# Networking\n\nNew intro.\n\nTCP uses a sliding window.\n\nUDP never does.\n\nThe end.\n");
      await waitFor(() => expect(thread().getByRole("button", { name: "Insert as note" })).toBeEnabled());
      await user.click(thread().getByRole("button", { name: "Insert as note" }));
      expect(save).toHaveBeenLastCalledWith("abc", expect.stringMatching(/UDP never does\.\n\n> \*\*Q: Why\?\*\*[\s\S]*\n\nThe end\.\n$/));
    });

    it("changes the nearest of two equal passages", async () => {
      const { save, pick, question, merge } = await open("Same.\n\nMiddle.\n\nSame.\n", ["Changed."]);
      await pick("Same.", "Ask", 1);
      await question("Why?");
      await merge();
      expect(save).toHaveBeenLastCalledWith("abc", "Same.\n\nMiddle.\n\nChanged.\n");
    });

    it("refuses a merge and a note when the passage was edited elsewhere", async () => {
      const { user, save, pick, question, merge, editSource } = await open(doc.markdown, ["UDP never does."]);
      await pick("UDP does not.", "Ask");
      await question("Why?");
      await editSource("# Networking\n\nTCP uses a sliding window.\n\nUDP sends datagrams.\n");
      expect(save).toHaveBeenCalledTimes(1);
      await merge();
      expect(await thread().findByRole("alert")).toHaveTextContent("The passage changed");
      await user.click(thread().getByRole("button", { name: "Insert as note" }));
      expect(await thread().findByRole("alert")).toHaveTextContent("The passage changed");
      expect(save).toHaveBeenCalledTimes(1);
      expect(within(screen.getByRole("article")).getByText("UDP sends datagrams.")).toBeInTheDocument();
    });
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

    await user.click(screen.getByRole("button", { name: "+ New chat" }));
    expect(registry.has("dr-selection")).toBe(false);

    // Reopened after its block was drawn again, the text is found on the page.
    await user.click(screen.getByRole("button", { name: "Edit source" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Sessions 3" }));
    await user.click(screen.getByRole("button", { name: /selection in Networking/ }));
    const reopened = registry.get("dr-selection")!.ranges[0];
    expect(reopened.toString()).toBe("uses a sliding window");
    expect(screen.getByRole("article")).toContainElement(reopened.startContainer.parentElement);
    vi.unstubAllGlobals();
  });

  it("highlights the same copy of a repeated word after a refresh, and the first one for older chats", async () => {
    const registry = new Map<string, { ranges: Range[] }>();
    vi.stubGlobal("CSS", { highlights: registry });
    vi.stubGlobal("Highlight", class {
      ranges: Range[];
      constructor(...ranges: Range[]) {
        this.ranges = ranges;
      }
    });
    const text = "A window opens. The window moves. The window grows.";
    // The window in the heading is outside the passage, so it is not counted.
    vi.spyOn(api, "getDoc").mockResolvedValue({ ...doc, markdown: `# The window\n\n${text}\n` });
    vi.spyOn(api, "ask").mockResolvedValue("An answer.");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const first = renderWithTheme(<DocumentView docId="abc" />);

    const para = await screen.findByText(text);
    const range = document.createRange();
    // With the space before the word, as a quick drag often selects it.
    range.setStart(para.firstChild!, text.lastIndexOf("window") - 1);
    range.setEnd(para.firstChild!, text.lastIndexOf("window") + 6);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    fireEvent.mouseUp(para);
    await act(() => vi.advanceTimersByTimeAsync(1));
    await user.click(screen.getByRole("button", { name: "Ask" }));
    const thread = within(screen.getByRole("complementary", { name: "Chat" })).getByRole("region");
    await user.type(within(thread).getByLabelText("Your question"), "Why?{Enter}");
    await waitFor(() => expect(api.saveChat).toHaveBeenCalled());
    const saved = vi.mocked(api.saveChat).mock.lastCall![1];
    expect(saved.scope).toMatchObject({ selection: "window", nth: 2 });
    first.unmount();

    const reopen = async (session: typeof saved) => {
      vi.mocked(api.listChats).mockResolvedValue([session]);
      const view = renderWithTheme(<DocumentView docId="abc" />);
      await waitFor(() => expect(registry.has("dr-selection")).toBe(true));
      const offset = registry.get("dr-selection")!.ranges[0].startOffset;
      view.unmount();
      return offset;
    };
    expect(await reopen(saved)).toBe(text.lastIndexOf("window"));
    const older = { ...saved, scope: { ...saved.scope, nth: undefined } };
    expect(await reopen(older)).toBe(text.indexOf("window"));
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
