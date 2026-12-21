import MarkdownBlock from "../../components/markdown_block/page";
import { t } from "../../I18n";
import { navigate } from "../../useHashRoute";
import AskPopup from "../ask_popup/page";
import ExportMenu from "../export_menu/page";
import SelectionToolbar from "../selection_toolbar/page";
import { Article, BarButton, Hint, Message, Page, SourceEditor, Status, Title, TopBar } from "./styledComponents";
import { useDocumentView } from "./useDocumentView";

type Props = { docId: string };

export default function DocumentView({ docId }: Props) {
  const view = useDocumentView(docId);
  const { doc, popup } = view;

  if (view.missing) return <Message>{t.reader.notFound}</Message>;
  if (!doc) return <Message>{t.reader.loading}</Message>;

  const isActive = (index: number) => !!popup && index >= popup.selection.start && index <= popup.selection.end;

  return (
    <Page>
      <TopBar>
        <BarButton onClick={() => navigate({ name: "home" })}>{t.reader.back}</BarButton>
        <Title>{doc.title}</Title>
        {view.saving && <Status>{t.reader.saving}</Status>}
        {view.draft === null ? (
          <>
            <BarButton onClick={view.undo} disabled={!view.canUndo}>
              {t.reader.undo}
            </BarButton>
            <BarButton onClick={view.startEdit}>{t.reader.edit}</BarButton>
            <ExportMenu markdown={doc.markdown} title={doc.title} />
          </>
        ) : (
          <>
            <BarButton onClick={view.cancelEdit}>{t.reader.cancel}</BarButton>
            <BarButton onClick={view.commitEdit}>{t.reader.doneEditing}</BarButton>
          </>
        )}
      </TopBar>
      {view.draft === null && <Hint>{t.reader.hint}</Hint>}
      <Article ref={view.contentRef} onMouseUp={view.handleMouseUp}>
        {view.draft === null ? (
          view.blocks.map((b) => <MarkdownBlock key={`${b.index}:${b.raw}`} block={b} active={isActive(b.index)} />)
        ) : (
          <SourceEditor
            aria-label={t.reader.edit}
            value={view.draft}
            onChange={(e) => view.setDraft(e.target.value)}
          />
        )}
      </Article>
      {view.selection && !popup && (
        <SelectionToolbar
          top={view.selection.top}
          left={view.selection.left}
          onAsk={() => view.openPopup("ask")}
          onSimplify={() => view.openPopup("simplify")}
        />
      )}
      {popup && (
        <AskPopup
          key={`${popup.selection.start}:${popup.selection.text}`}
          request={popup}
          document={doc.markdown}
          passage={view.passage}
          onClose={view.closePopup}
          onReplace={view.replacePassage}
          onInsertNote={view.insertNote}
        />
      )}
    </Page>
  );
}
