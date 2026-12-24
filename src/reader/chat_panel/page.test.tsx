import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type ChatSession, type SelectionScope } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import { useTextSettings } from "../text_settings/useTextSettings";
import ChatPanel from "./page";
import { useChatSessions } from "./useChatSessions";

const selection: SelectionScope = {
  kind: "selection",
  label: "selection in §1 Problem statement",
  passage: "The root cause is retries.",
  selection: "root cause",
  start: 2,
};

/** The two outer buttons stand for the toolbar on selected text. */
function Harness() {
  const chats = useChatSessions("doc1");
  return (
    <>
      <button type="button" onClick={() => chats.askAboutSelection(selection, false)}>
        Ask
      </button>
      <button type="button" onClick={() => chats.askAboutSelection(selection, true)}>
        Simplify
      </button>
      <ChatPanel document="# Orders" docTitle="Orders API" chats={chats} onApply={vi.fn()} onInsertNote={vi.fn()} />
    </>
  );
}

/** Hidden threads have no role. */
const visiblePanel = () => screen.getByRole("region");

beforeEach(() => {
  vi.spyOn(api, "listChats").mockResolvedValue([]);
  vi.spyOn(api, "saveChat").mockImplementation(async (_docId, session) => ({ ...session, updatedAt: new Date().toISOString() }));
  vi.spyOn(api, "deleteChat").mockResolvedValue();
});
afterEach(() => vi.restoreAllMocks());

describe("ChatPanel", () => {
  it("starts with a chat about the whole document, without scope tabs", () => {
    renderWithTheme(<Harness />);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(visiblePanel()).toHaveTextContent("Scope: whole document · Orders API");
    expect(within(visiblePanel()).getByRole("button", { name: "Apply to document" })).toBeInTheDocument();
  });

  it("zooms the chat on its own, keeps it across reloads and leaves the text size alone", async () => {
    localStorage.clear();
    localStorage.setItem("deep-read:text", JSON.stringify({ scale: 1.3, font: "ui" }));
    const user = userEvent.setup();
    function Zoomed() {
      const settings = useTextSettings();
      const chats = useChatSessions("doc1");
      return (
        <>
          <output>{settings.scale}</output>
          <ChatPanel document="# Orders" docTitle="Orders API" chats={chats} onApply={vi.fn()} onInsertNote={vi.fn()} zoom={settings.chat} />
        </>
      );
    }
    const first = renderWithTheme(<Zoomed />);
    const zoom = () => screen.getByRole("group", { name: "Chat text size" });
    // It starts at the text column's level.
    expect(zoom()).toHaveTextContent("130%");
    await user.click(screen.getByRole("button", { name: "Increase chat text size" }));
    expect(zoom()).toHaveTextContent("140%");
    expect(document.querySelector("[style*='--chat-scale']")).toHaveStyle({ "--chat-scale": "1.4" });
    expect(screen.getByRole("status")).toHaveTextContent("1.3");

    first.unmount();
    renderWithTheme(<Zoomed />);
    expect(zoom()).toHaveTextContent("140%");
    await user.click(screen.getByRole("button", { name: "Decrease chat text size" }));
    expect(JSON.parse(localStorage.getItem("deep-read:text")!)).toEqual({ scale: 1.3, font: "ui", chatScale: 1.3 });
  });
});

describe("ChatPanel sessions", () => {
  const questionBox = () => within(visiblePanel()).getByLabelText("Your question");
  const newChat = () => screen.getByRole("button", { name: "+ New chat" });
  const sessionsButton = () => screen.getByRole("button", { name: /^Sessions \d+$/ });
  const list = () => screen.queryByRole("list", { name: "Chat sessions" });
  /** The row that starts with this title, not its Delete button. */
  const findRow = (title: RegExp) => within(list()!).queryByRole("button", { name: new RegExp(`^${title.source}`) });
  const row = (title: RegExp) => findRow(title)!;
  const deleteButton = (title: RegExp) => within(list()!).getByRole("button", { name: new RegExp(`^Delete.*${title.source}`) });
  const echo = () => vi.spyOn(api, "ask").mockImplementation(async (body) => `Answer to ${body.question}`);

  /** Answers wait until the test finishes them by question. An abort rejects, as fetch does. */
  function heldAnswers() {
    const finish = new Map<string, (text: string) => void>();
    const signals = new Map<string, AbortSignal>();
    vi.spyOn(api, "ask").mockImplementation(
      (body, _onText, signal) =>
        new Promise((resolve, reject) => {
          finish.set(body.question!, resolve);
          signals.set(body.question!, signal!);
          signal!.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    return { finish, signals };
  }

  it("starts an empty chat with an empty history, and returns to the earlier one with its turns", async () => {
    const ask = echo();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.type(questionBox(), "First?{Enter}");
    expect(await screen.findByText("Answer to First?")).toBeVisible();

    await user.click(newChat());
    expect(visiblePanel()).not.toHaveTextContent("First?");
    expect(questionBox()).toHaveFocus();
    await user.type(questionBox(), "Second?{Enter}");
    expect(await screen.findByText("Answer to Second?")).toBeVisible();
    expect(ask.mock.calls[1][0].history).toEqual([]);

    await user.click(sessionsButton());
    expect(screen.queryByRole("region")).toBeNull();
    await user.click(row(/First\?/));
    expect(list()).toBeNull();
    expect(visiblePanel()).toHaveTextContent("Answer to First?");
    expect(visiblePanel()).not.toHaveTextContent("Second?");

    await user.type(questionBox(), "Third?{Enter}");
    expect(await screen.findByText("Answer to Third?")).toBeVisible();
    expect(ask.mock.calls[2][0].history).toEqual([{ question: "First?", answer: "Answer to First?" }]);
  });

  it("does not add a second chat when the open one is still empty", async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.click(newChat());
    await user.click(newChat());
    expect(sessionsButton()).toHaveTextContent("Sessions 1");
    expect(questionBox()).toHaveFocus();
  });

  it("finishes an answer in its own chat after a switch", async () => {
    const { finish } = heldAnswers();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.type(questionBox(), "Slow?{Enter}");
    await user.click(newChat());
    expect(sessionsButton()).toHaveTextContent("Sessions 2");
    await user.click(sessionsButton());
    expect(row(/Slow\?/)).toHaveTextContent("Whole document · Answering…");

    await act(async () => finish.get("Slow?")!("Done at last."));
    expect(row(/Slow\?/)).toHaveTextContent("1 question");
    await user.click(row(/New chat/));
    expect(visiblePanel()).not.toHaveTextContent("Done at last.");
    await user.click(sessionsButton());
    await user.click(row(/Slow\?/));
    expect(visiblePanel()).toHaveTextContent("Done at last.");
  });

  it("keeps a half typed question while another chat is open", async () => {
    echo();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.type(questionBox(), "First?{Enter}");
    await screen.findByText("Answer to First?");
    await user.type(questionBox(), "And then");
    await user.click(newChat());
    expect(questionBox()).toHaveValue("");
    await user.click(sessionsButton());
    await user.click(row(/First\?/));
    expect(questionBox()).toHaveValue("And then");
  });

  it("stops only the visible chat's answer with Escape", async () => {
    const { signals } = heldAnswers();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.type(questionBox(), "One?{Enter}");
    await user.click(newChat());
    await user.type(questionBox(), "Two?{Enter}");
    await user.keyboard("{Escape}");
    expect(signals.get("Two?")!.aborted).toBe(true);
    expect(signals.get("One?")!.aborted).toBe(false);
  });

  it("opens, picks and closes the list with the keyboard, without stopping an answer", async () => {
    const { signals } = heldAnswers();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.type(questionBox(), "One?{Enter}");
    await user.click(newChat());
    await user.type(questionBox(), "Two?{Enter}");

    sessionsButton().focus();
    await user.keyboard("{Enter}");
    expect(sessionsButton()).toHaveAttribute("aria-expanded", "true");
    expect(row(/Two\?/)).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(list()).toBeNull();
    expect(sessionsButton()).toHaveFocus();
    expect(signals.get("Two?")!.aborted).toBe(false);

    await user.keyboard("{Enter}");
    // Past the Delete button of the first row.
    await user.tab();
    await user.tab();
    expect(row(/One\?/)).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(list()).toBeNull();
    expect(visiblePanel()).toHaveTextContent("One?");
    expect(questionBox()).toHaveFocus();
  });

  it("lets the bar wrap, so its buttons stay reachable in a narrow column", () => {
    renderWithTheme(<Harness />);
    expect(newChat().parentElement).toHaveStyle({ flexWrap: "wrap" });
  });

  it("adds a chat for every Ask on selected text, and closes the list to show it", async () => {
    echo();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.click(screen.getByRole("button", { name: "Ask" }));
    expect(visiblePanel()).toHaveTextContent("Scope: selection in §1 Problem statement");
    expect(within(visiblePanel()).getByRole("button", { name: "Merge into passage" })).toBeInTheDocument();
    expect(questionBox()).toHaveFocus();
    await user.type(questionBox(), "Which retries?{Enter}");
    await screen.findByText("Answer to Which retries?");

    await user.click(sessionsButton());
    await user.click(screen.getByRole("button", { name: "Ask" }));
    expect(list()).toBeNull();
    expect(visiblePanel()).not.toHaveTextContent("Which retries?");
    expect(sessionsButton()).toHaveTextContent("Sessions 3");
    await user.click(sessionsButton());
    expect(row(/Which retries\?/)).toHaveTextContent("selection in §1 Problem statement · 1 question");
  });

  it("starts a chat about the whole document from an unused selection chat", async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.click(screen.getByRole("button", { name: "Ask" }));
    await user.click(newChat());
    expect(visiblePanel()).toHaveTextContent("Scope: whole document · Orders API");
  });

  it("asks to simplify once, not again when the chat is reopened", async () => {
    const ask = echo();
    const user = userEvent.setup();
    renderWithTheme(<Harness />);
    await user.click(screen.getByRole("button", { name: "Simplify" }));
    expect(await screen.findByText("Answer to Explain this more simply")).toBeVisible();
    await user.click(newChat());
    await user.click(sessionsButton());
    await user.click(row(/Explain this more simply/));
    expect(visiblePanel()).toHaveTextContent("Answer to Explain this more simply");
    expect(ask).toHaveBeenCalledTimes(1);
  });

  const saved = (id: string, questions: string[], updatedAt: string): ChatSession => ({
    id,
    scope: { kind: "document" },
    turns: questions.map((question) => ({ question, answer: `Answer to ${question}` })),
    updatedAt,
  });
  const earlier = [
    saved("new", ["Newest?", "And more?"], "2026-01-02T00:00:00.000Z"),
    saved("old", ["Oldest?"], "2026-01-01T00:00:00.000Z"),
  ];

  /** The saved chats arrive when the test calls the returned function. */
  function heldList() {
    let load = (_sessions: ChatSession[]) => {};
    vi.mocked(api.listChats).mockImplementation(() => new Promise((resolve) => (load = resolve)));
    return (sessions: ChatSession[]) => act(async () => load(sessions));
  }

  describe("saved sessions", () => {
    it("opens the latest saved chat with all its turns", async () => {
      const load = heldList();
      const user = userEvent.setup();
      renderWithTheme(<Harness />);
      expect(api.listChats).toHaveBeenCalledWith("doc1");
      await load(earlier);
      expect(visiblePanel()).toHaveTextContent("Answer to Newest?");
      expect(visiblePanel()).toHaveTextContent("Answer to And more?");
      expect(sessionsButton()).toHaveTextContent("Sessions 2");
      await user.click(sessionsButton());
      await user.click(row(/Oldest\?/));
      expect(visiblePanel()).toHaveTextContent("Answer to Oldest?");
      expect(api.saveChat).not.toHaveBeenCalled();
    });

    it("stays in the active chat when a question was asked or typed before the list loads", async () => {
      heldAnswers();
      const user = userEvent.setup();
      const load = heldList();
      const first = renderWithTheme(<Harness />);
      await user.type(questionBox(), "Mine?{Enter}");
      await load(earlier);
      expect(visiblePanel()).toHaveTextContent("Mine?");
      expect(sessionsButton()).toHaveTextContent("Sessions 3");
      first.unmount();

      const loadAgain = heldList();
      renderWithTheme(<Harness />);
      await user.type(questionBox(), "Half");
      await loadAgain(earlier);
      expect(questionBox()).toHaveValue("Half");
    });

    it("shows why the list did not load, and still chats", async () => {
      echo();
      vi.mocked(api.listChats).mockRejectedValue(new Error("server down"));
      const user = userEvent.setup();
      renderWithTheme(<Harness />);
      expect(await screen.findByRole("alert")).toHaveTextContent("Earlier chats could not be loaded: server down");
      await user.type(questionBox(), "Still?{Enter}");
      expect(await screen.findByText("Answer to Still?")).toBeVisible();
    });

    it("saves a chat after its first answer, not while it is empty", async () => {
      echo();
      const user = userEvent.setup();
      renderWithTheme(<Harness />);
      await user.click(newChat());
      expect(api.saveChat).not.toHaveBeenCalled();
      await user.type(questionBox(), "First?{Enter}");
      await waitFor(() => expect(api.saveChat).toHaveBeenCalledTimes(1));
      const [docId, session] = vi.mocked(api.saveChat).mock.calls[0];
      expect(docId).toBe("doc1");
      expect(session.id).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
      expect(session).toMatchObject({ scope: { kind: "document" }, turns: [{ question: "First?", answer: "Answer to First?" }] });
    });

    it("marks a failed save, keeps the turn, and saves the whole chat with the next turn", async () => {
      echo();
      vi.mocked(api.saveChat).mockRejectedValueOnce(new Error("disk full"));
      const user = userEvent.setup();
      renderWithTheme(<Harness />);
      await user.type(questionBox(), "First?{Enter}");
      expect(await screen.findByText("Answer to First?")).toBeVisible();
      await user.click(sessionsButton());
      await waitFor(() => expect(row(/First\?/)).toHaveTextContent("Not saved"));

      await user.click(row(/First\?/));
      await user.type(questionBox(), "Second?{Enter}");
      await screen.findByText("Answer to Second?");
      await user.click(sessionsButton());
      await waitFor(() => expect(row(/First\?/)).not.toHaveTextContent("Not saved"));
      expect(vi.mocked(api.saveChat).mock.lastCall![1].turns).toHaveLength(2);
    });
  });

  describe("delete", () => {
    /** Opens the list on the saved chats. */
    async function open(sessions = earlier) {
      vi.mocked(api.listChats).mockResolvedValue(sessions);
      const user = userEvent.setup();
      renderWithTheme(<Harness />);
      await screen.findByText(`Answer to ${sessions[0].turns[0].question}`);
      await user.click(sessionsButton());
      return user;
    }

    it("asks to confirm first, then opens the latest remaining chat", async () => {
      const user = await open();
      await user.click(deleteButton(/Newest\?/));
      expect(deleteButton(/Newest\?/)).toHaveTextContent("Delete?");
      expect(api.deleteChat).not.toHaveBeenCalled();
      expect(row(/Newest\?/)).toBeInTheDocument();

      await user.click(deleteButton(/Newest\?/));
      await waitFor(() => expect(findRow(/Newest\?/)).toBeNull());
      expect(api.deleteChat).toHaveBeenCalledExactlyOnceWith("doc1", "new");
      expect(row(/Oldest\?/)).toHaveAttribute("aria-current", "true");
      await user.keyboard("{Escape}");
      expect(list()).toBeNull();
      expect(visiblePanel()).toHaveTextContent("Answer to Oldest?");
    });

    it("opens an empty new chat after the last one is deleted", async () => {
      const user = await open([earlier[1]]);
      await user.dblClick(deleteButton(/Oldest\?/));
      await waitFor(() => expect(list()).toBeNull());
      expect(sessionsButton()).toHaveTextContent("Sessions 1");
      expect(visiblePanel()).not.toHaveTextContent("Oldest?");
      expect(questionBox()).toHaveFocus();
    });

    it("keeps the chat and shows the error when the delete fails", async () => {
      vi.mocked(api.deleteChat).mockRejectedValue(new Error("server down"));
      const user = await open();
      await user.dblClick(deleteButton(/Oldest\?/));
      expect(await screen.findByRole("alert")).toHaveTextContent("The chat was not deleted: server down");
      expect(row(/Oldest\?/)).toBeInTheDocument();
    });

    it("stops a running answer and saves nothing, also when it finishes during the delete", async () => {
      const { finish, signals } = heldAnswers();
      let deleted = () => {};
      vi.mocked(api.deleteChat).mockImplementation(() => new Promise((resolve) => (deleted = resolve)));
      const user = await open();
      await user.click(row(/Newest\?/));
      await user.type(questionBox(), "Late?{Enter}");
      await user.click(sessionsButton());
      await user.dblClick(deleteButton(/Newest\?/));
      await act(async () => finish.get("Late?")!("Too late."));
      await act(async () => deleted());
      expect(findRow(/Newest\?/)).toBeNull();
      expect(api.saveChat).not.toHaveBeenCalled();

      // A chat that was never saved needs no request, removing it stops its answer.
      await user.click(newChat());
      await user.type(questionBox(), "Never?{Enter}");
      await user.click(sessionsButton());
      await user.dblClick(deleteButton(/Never\?/));
      await waitFor(() => expect(signals.get("Never?")!.aborted).toBe(true));
      expect(findRow(/Never\?/)).toBeNull();
      expect(api.deleteChat).toHaveBeenCalledTimes(1);
      expect(api.saveChat).not.toHaveBeenCalled();
    });
  });
});
