import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import AskPopup from "./page";

const selection = { text: "quantum tunnelling", start: 1, end: 1, top: 0, left: 0 };

function setup(mode: "ask" | "simplify" = "ask") {
  const props = { onClose: vi.fn(), onReplace: vi.fn(), onInsertNote: vi.fn() };
  renderWithTheme(<AskPopup request={{ mode, selection }} document="# Doc" passage="Para" {...props} />);
  return props;
}

describe("AskPopup", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders the selected text", () => {
    setup();
    expect(screen.getByRole("dialog")).toHaveTextContent("quantum tunnelling");
  });

  it("asks a question, then merges the answer into the document", async () => {
    const ask = vi.spyOn(api, "ask").mockImplementation(async (body, onText) => {
      const text = body.mode === "merge" ? "```markdown\nRewritten para\n```" : "It is a wave thing.";
      onText(text);
      return text;
    });
    const props = setup();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Your question"), "What is it?{Enter}");
    expect(await screen.findByText("It is a wave thing.")).toBeInTheDocument();
    expect(ask.mock.calls[0][0]).toMatchObject({ mode: "ask", question: "What is it?", selection: "quantum tunnelling" });

    await user.click(screen.getByRole("button", { name: "Merge into document" }));
    expect(await screen.findByText("Rewritten para")).toBeInTheDocument();
    expect(ask.mock.calls[1][0].history).toEqual([{ question: "What is it?", answer: "It is a wave thing." }]);

    await user.click(screen.getByRole("button", { name: "Accept rewrite" }));
    expect(props.onReplace).toHaveBeenCalledWith("Rewritten para");
  });

  it("runs simplify automatically and can insert the thread as a note", async () => {
    vi.spyOn(api, "ask").mockResolvedValue("Simple words.");
    const props = setup("simplify");
    expect(await screen.findByText("Simple words.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Insert as note" }));
    expect(props.onInsertNote).toHaveBeenCalledWith(expect.stringContaining("> Simple words."));
  });

  it("shows agent errors", async () => {
    vi.spyOn(api, "ask").mockRejectedValue(new Error("claude not found"));
    setup("simplify");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("claude not found"));
  });
});
