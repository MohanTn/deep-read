import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderWithTheme } from "../../test-utils";
import { useTextSettings } from "../text_settings/useTextSettings";
import ChatPanel from "./page";
import type { ChatTab, SelectionChat } from "./types";

const selectionChat: SelectionChat = {
  key: "1",
  tabLabel: "§1 · The root cause is…",
  scopeLabel: "selection in §1 Problem statement",
  passage: "The root cause is retries.",
  text: "The root cause is retries.",
  simplify: false,
};

function Harness({ initial }: { initial: SelectionChat | null }) {
  const [selection, setSelection] = useState(initial);
  const [tab, setTab] = useState<ChatTab>("selection");
  return (
    <ChatPanel
      document="# Orders"
      docTitle="Orders API"
      selection={selection}
      tab={tab}
      onTab={setTab}
      onCloseSelection={() => setSelection(null)}
      onApplyPassage={vi.fn()}
      onInsertPassageNote={vi.fn()}
      onApplyDocument={vi.fn()}
      onInsertDocumentNote={vi.fn()}
    />
  );
}

const visiblePanel = () => screen.getAllByRole("tabpanel").find((p) => !p.hidden)!;

describe("ChatPanel", () => {
  it("covers the whole document when no selection chat is open", () => {
    renderWithTheme(<Harness initial={null} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Whole document"]);
    expect(screen.getByRole("tab", { name: "Whole document" })).toHaveAttribute("aria-selected", "true");
    expect(visiblePanel()).toHaveTextContent("Scope: whole document · Orders API");
    expect(within(visiblePanel()).getByRole("button", { name: "Apply to document" })).toBeInTheDocument();
  });

  it("shows the open selection chat, switches tabs and falls back to the document when it is closed", async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness initial={selectionChat} />);
    expect(screen.getByRole("tab", { name: "§1 · The root cause is…" })).toHaveAttribute("aria-selected", "true");
    expect(visiblePanel()).toHaveTextContent("Scope: selection in §1 Problem statement");
    expect(within(visiblePanel()).getByRole("button", { name: "Merge into passage" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Whole document" }));
    expect(visiblePanel()).toHaveTextContent("whole document · Orders API");
    await user.click(screen.getByRole("tab", { name: "§1 · The root cause is…" }));
    expect(visiblePanel()).toHaveTextContent("selection in §1");

    await user.click(screen.getByRole("button", { name: "Close this chat, back to the whole document" }));
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(visiblePanel()).toHaveTextContent("whole document · Orders API");
  });

  it("zooms the chat on its own, keeps it across reloads and leaves the text size alone", async () => {
    localStorage.clear();
    localStorage.setItem("deep-read:text", JSON.stringify({ scale: 1.3, font: "ui" }));
    const user = userEvent.setup();
    function Zoomed() {
      const settings = useTextSettings();
      return (
        <>
          <output>{settings.scale}</output>
          <ChatPanel
            document="# Orders"
            docTitle="Orders API"
            selection={null}
            tab="document"
            onTab={vi.fn()}
            onCloseSelection={vi.fn()}
            onApplyPassage={vi.fn()}
            onInsertPassageNote={vi.fn()}
            onApplyDocument={vi.fn()}
            onInsertDocumentNote={vi.fn()}
            zoom={settings.chat}
          />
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
