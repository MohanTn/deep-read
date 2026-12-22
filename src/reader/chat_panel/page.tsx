import { t } from "../../I18n";
import ChatThread from "../chat_thread/page";
import { CloseTab, Level, Scaled, Tab, TabBar, TabButton, Tabs, ZoomButton, ZoomGroup } from "./styledComponents";
import type { ChatTab, ChatZoom, SelectionChat } from "./types";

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
  /** The chat's own text size. Without it the chat stays at its normal size. */
  zoom?: ChatZoom;
};

const DOCUMENT_THREAD = { kind: "document" } as const;

/** Docked chat: a Whole document tab that is always there, and a tab for the open selection chat. */
export default function ChatPanel(props: Props) {
  const { document, docTitle, selection, onTab, zoom } = props;
  const tab = selection ? props.tab : "document";

  return (
    <Scaled $scale={zoom?.scale ?? 1}>
      <TabBar>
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
        {zoom && (
          <ZoomGroup role="group" aria-label={t.chat.zoomLabel}>
            <ZoomButton aria-label={t.chat.zoomOut} title={t.chat.zoomOut} onClick={zoom.zoomOut} disabled={!zoom.canZoomOut}>
              {t.chat.zoomOutGlyph}
            </ZoomButton>
            <Level aria-label={t.chat.zoomReset} title={t.chat.zoomReset} onClick={zoom.reset}>
              {Math.round(zoom.scale * 100)}%
            </Level>
            <ZoomButton aria-label={t.chat.zoomIn} title={t.chat.zoomIn} onClick={zoom.zoomIn} disabled={!zoom.canZoomIn}>
              {t.chat.zoomInGlyph}
            </ZoomButton>
          </ZoomGroup>
        )}
      </TabBar>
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
    </Scaled>
  );
}
