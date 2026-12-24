import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ComponentProps } from "react";
import { api, type ChatScope } from "../../lib/api";
import type { Turn } from "../../lib/blocks";
import { renderWithTheme } from "../../test-utils";
import ChatThread from "./page";

const selection: ChatScope = { kind: "selection", label: "selection in §1 Intro", passage: "Para", selection: "quantum tunnelling", start: 1 };

/** Keeps the turns, as the chat panel does. */
function Harness({ onTurn, ...props }: Omit<ComponentProps<typeof ChatThread>, "turns">) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const add = (turn: Turn) => {
    onTurn(turn);
    setTurns((prev) => [...prev, turn]);
  };
  return <ChatThread {...props} turns={turns} onTurn={add} />;
}

function setup(scope: ChatScope = selection, simplify = false) {
  const props = { onApply: vi.fn(async () => {}), onInsertNote: vi.fn(async () => {}), onTurn: vi.fn(), onPending: vi.fn() };
  renderWithTheme(<Harness scope={scope} simplify={simplify} document="# Doc" scopeLabel="selection in §1 Intro" {...props} />);
  return props;
}

describe("ChatThread", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the scope and the selected passage", () => {
    setup();
    const thread = screen.getByRole("region", { name: "selection in §1 Intro" });
    expect(thread).toHaveTextContent("Scope: selection in §1 Intro");
    expect(thread).toHaveTextContent("quantum tunnelling");
    expect(screen.getByRole("button", { name: "Merge into passage" })).toBeDisabled();
  });

  it("asks a question, then merges the answer into the passage", async () => {
    const ask = vi.spyOn(api, "ask").mockImplementation(async (body, onText) => {
      const text = body.mode === "merge" ? "```markdown\nRewritten para\n```" : "It is a wave thing.";
      onText(text);
      return text;
    });
    const props = setup();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Your question"), "What is it?{Enter}");
    expect(await screen.findByText("It is a wave thing.")).toBeInTheDocument();
    expect(ask.mock.calls[0][0]).toMatchObject({ mode: "ask", question: "What is it?", selection: "quantum tunnelling", passage: "Para" });

    await user.click(screen.getByRole("button", { name: "Merge into passage" }));
    expect(await screen.findByText("Rewritten para")).toBeInTheDocument();
    expect(ask.mock.calls[1][0].history).toEqual([{ question: "What is it?", answer: "It is a wave thing." }]);

    await user.click(screen.getByRole("button", { name: "Accept rewrite" }));
    expect(props.onApply).toHaveBeenCalledWith("Rewritten para");
    await waitFor(() => expect(screen.queryByText("Rewritten para")).toBeNull());
    expect(screen.getByText("It is a wave thing.")).toBeInTheDocument();
  });

  it("explains why a rewrite was not written and keeps it on screen", async () => {
    vi.spyOn(api, "ask").mockImplementation(async (body) => (body.mode === "merge" ? "Rewritten para" : "An answer."));
    const props = setup();
    props.onApply.mockRejectedValue(new Error("The passage changed"));
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Your question"), "What is it?{Enter}");
    await screen.findByText("An answer.");
    await user.click(screen.getByRole("button", { name: "Merge into passage" }));
    await user.click(await screen.findByRole("button", { name: "Accept rewrite" }));
    expect((await screen.findByRole("alert")).textContent).toBe("The passage changed");
    expect(screen.getByText("Rewritten para")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept rewrite" })).toBeEnabled();
  });

  it("reports the question while it is answered, then the finished turn", async () => {
    let finish = (_text: string) => {};
    vi.spyOn(api, "ask").mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const props = setup();
    await userEvent.type(screen.getByLabelText("Your question"), "Why?{Enter}");
    expect(props.onPending).toHaveBeenLastCalledWith("Why?");
    expect(props.onTurn).not.toHaveBeenCalled();

    finish(" Because. ");
    expect(await screen.findByText("Because.")).toBeInTheDocument();
    expect(props.onTurn).toHaveBeenCalledExactlyOnceWith({ question: "Why?", answer: "Because." });
    expect(props.onPending).toHaveBeenLastCalledWith(null);
  });

  it("runs simplify automatically and can insert the thread as a note", async () => {
    vi.spyOn(api, "ask").mockResolvedValue("Simple words.");
    const props = setup(selection, true);
    expect(await screen.findByText("Simple words.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Insert as note" }));
    expect(props.onInsertNote).toHaveBeenCalledWith(expect.stringContaining("> Simple words."));
  });

  it("does not ask to simplify again in a chat that already has turns", () => {
    const ask = vi.spyOn(api, "ask").mockResolvedValue("Simple words.");
    renderWithTheme(
      <ChatThread
        scope={selection}
        simplify
        document="# Doc"
        scopeLabel="selection in §1 Intro"
        turns={[{ question: "Explain this more simply", answer: "Simple words." }]}
        onTurn={vi.fn()}
        onApply={vi.fn()}
        onInsertNote={vi.fn()}
      />,
    );
    expect(screen.getByText("Simple words.")).toBeInTheDocument();
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks about the whole document from a suggestion and applies the revision", async () => {
    const ask = vi.spyOn(api, "ask").mockImplementation(async (body) => (body.mode === "merge" ? "# Revised\n" : "Two risks."));
    const props = setup({ kind: "document" });
    const user = userEvent.setup();
    expect(screen.getByText("Select text in the page to start a chat about just that passage.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Summarize open risks" }));
    expect(await screen.findByText("Two risks.")).toBeInTheDocument();
    expect(ask.mock.calls[0][0]).toEqual({ mode: "ask", document: "# Doc", question: "Summarize open risks", history: [] });

    await user.click(screen.getByRole("button", { name: "Apply to document" }));
    await user.click(await screen.findByRole("button", { name: "Accept rewrite" }));
    expect(ask.mock.calls[1][0]).toMatchObject({ mode: "merge", document: "# Doc" });
    expect(ask.mock.calls[1][0]).not.toHaveProperty("passage");
    expect(props.onApply).toHaveBeenCalledWith("# Revised");
  });

  it("stops a streaming answer with Escape", async () => {
    vi.spyOn(api, "ask").mockImplementation((_body, _onText, signal) => new Promise((_r, reject) => signal?.addEventListener("abort", () => reject(new Error("aborted")))));
    setup();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Your question"), "Why?{Enter}");
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Thinking…")).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows agent errors", async () => {
    vi.spyOn(api, "ask").mockRejectedValue(new Error("claude not found"));
    setup(selection, true);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Agent error: claude not found"));
  });
});
