import { t } from "../../I18n";
import ChatThread from "../chat_thread/page";
import { CloseTab, Tab, TabButton, Tabs } from "./styledComponents";
import type { ChatTab, SelectionChat } from "./types";

type Props = {
  document: string;
  docTitle: string;
  /** The open selection chat. Without one the chat covers the whole document. */
  selection: SelectionChat | null;
  tab: ChatTab;
  onTab: (tab: ChatTab) => void;
  onCloseSelection: () => void;
  onApplyPassage: (markdown: string) => void;
  onInsertPassageNote: (markdown: string) => void;
  onApplyDocument: (markdown: string) => void;
  onInsertDocumentNote: (markdown: string) => void;
};

const DOCUMENT_THREAD = { kind: "document" } as const;

/** Docked chat: a Whole document tab that is always there, and a tab for the open selection chat. */
export default function ChatPanel(props: Props) {
  const { document, docTitle, selection, onTab } = props;
  const tab = selection ? props.tab : "document";

  return (
    <>
      <Tabs role="tablist" aria-label={t.chat.tabs}>
        <Tab $active={tab === "document"}>
          <TabButton role="tab" aria-selected={tab === "document"} onClick={() => onTab("document")}>
            {t.chat.docTab}
          </TabButton>
        </Tab>
        {selection && (
          <Tab $active={tab === "selection"} title={selection.text}>
            <TabButton role="tab" aria-selected={tab === "selection"} onClick={() => onTab("selection")}>
              {selection.tabLabel}
            </TabButton>
            <CloseTab aria-label={t.chat.closeSelection} title={t.chat.closeSelection} onClick={props.onCloseSelection}>
              ×
            </CloseTab>
          </Tab>
        )}
      </Tabs>
      {selection && (
        <ChatThread
          key={selection.key}
          scope={{ kind: "selection", passage: selection.passage, selection: selection.text, simplify: selection.simplify }}
          document={document}
          scopeLabel={selection.scopeLabel}
          hidden={tab !== "selection"}
          onApply={props.onApplyPassage}
          onInsertNote={props.onInsertPassageNote}
        />
      )}
      <ChatThread
        scope={DOCUMENT_THREAD}
        document={document}
        scopeLabel={`${t.chat.docScope} · ${docTitle}`}
        hidden={tab !== "document"}
        onApply={props.onApplyDocument}
        onInsertNote={props.onInsertDocumentNote}
      />
    </>
  );
}
