import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import type { ChatSession } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import SessionList from "./page";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const session = (id: string, questions: string[], minutes: number): ChatSession => ({
  id,
  scope: { kind: "document" },
  turns: questions.map((question) => ({ question, answer: "Answer." })),
  updatedAt: minutesAgo(minutes),
});

function setup(props: Partial<ComponentProps<typeof SessionList>>) {
  const handlers = { onOpen: vi.fn(), onDelete: vi.fn() };
  renderWithTheme(<SessionList sessions={[]} activeId="a" pending={{}} unsaved={{}} {...handlers} {...props} />);
  return handlers;
}

/** The rows, without their Delete buttons. */
const rows = () => screen.getAllByRole("button", { name: /^(?!Delete)/ });

describe("SessionList", () => {
  it("lists the newest chat first with its title, question count and age, and marks the active one", () => {
    const sessions = [session("old", ["Which risks are open?", "And why?"], 5), session("new", ["What is missing?"], 0), session("empty", [], 2)];
    setup({ sessions, activeId: "old" });
    expect(rows().map((row) => row.textContent)).toEqual([
      "What is missing?Whole document · 1 question · just now",
      "New chatWhole document · 0 questions · 2 minutes ago",
      "Which risks are open?Whole document · 2 questions · 5 minutes ago",
    ]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([null, null, "true"]);
    expect(rows()[2]).toHaveFocus();
  });

  it("shows the running question of a chat without turns as its title", () => {
    setup({ sessions: [session("a", [], 0)], pending: { a: "Why a race?" } });
    expect(rows()[0]).toHaveTextContent("Why a race?Whole document · Answering…");
  });

  it("names the passage of a selection chat, and says when a chat is not saved", () => {
    const scope = { kind: "selection", label: "selection in §1 Intro", passage: "Para", selection: "Para", start: 1 } as const;
    setup({ sessions: [{ ...session("a", ["Why?"], 0), scope }], unsaved: { a: true } });
    expect(rows()[0]).toHaveTextContent("Why?selection in §1 Intro · 1 question · just now · Not saved");
  });

  it("opens the picked chat", async () => {
    const { onOpen } = setup({ sessions: [session("a", ["One?"], 0), session("b", ["Two?"], 1)] });
    await userEvent.click(rows()[1]);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("b");
  });

  it("deletes on the second click only, and forgets the first one when the focus leaves", async () => {
    const user = userEvent.setup();
    const { onDelete, onOpen } = setup({ sessions: [session("a", ["One?"], 0)] });
    const button = screen.getByRole("button", { name: "Delete chat: One?" });
    await user.click(button);
    expect(button).toHaveTextContent("Delete?");
    await user.tab();
    expect(button.textContent).toBe("Delete");

    await user.click(button);
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(button);
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("a");
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByRole("list")).toHaveFocus();
  });
});
