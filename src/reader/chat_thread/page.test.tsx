import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import ChatThread from "./page";
import type { ChatScope } from "./useChatThread";

const selection: ChatScope = { kind: "selection", passage: "Para", selection: "quantum tunnelling" };

function setup(scope: ChatScope = selection) {
  const props = { onApply: vi.fn(), onInsertNote: vi.fn() };
  renderWithTheme(<ChatThread scope={scope} document="# Doc" scopeLabel="selection in §1 Intro" {...props} />);
  return props;
}

describe("ChatThread", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the scope and the selected passage", () => {
    setup();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Scope: selection in §1 Intro");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("quantum tunnelling");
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
  });

  it("runs simplify automatically and can insert the thread as a note", async () => {
    vi.spyOn(api, "ask").mockResolvedValue("Simple words.");
    const props = setup({ ...selection, simplify: true } as ChatScope);
    expect(await screen.findByText("Simple words.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Insert as note" }));
    expect(props.onInsertNote).toHaveBeenCalledWith(expect.stringContaining("> Simple words."));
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
    setup({ ...selection, simplify: true } as ChatScope);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("claude not found"));
  });
});
