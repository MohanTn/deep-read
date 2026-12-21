import AppShell from "../../components/app_shell/page";
import { PanelButton, PanelHeading, PanelSection, PanelText, Pill } from "../../components/app_shell/styledComponents";
import Icon from "../../components/icon/page";
import MarkdownBlock from "../../components/markdown_block/page";
import { t } from "../../I18n";
import { navigate } from "../../useHashRoute";
import AskPopup from "../ask_popup/page";
import EvidenceCard from "../evidence_card/page";
import { useEvidence } from "../evidence_card/useEvidence";
import ExportMenu from "../export_menu/page";
import FilePanel from "../file_panel/page";
import Outline from "../outline/page";
import ResearchPanel from "../research_panel/page";
import SelectionToolbar from "../selection_toolbar/page";
import TextSettings from "../text_settings/page";
import { useTextSettings } from "../text_settings/useTextSettings";
import { Article, BarButton, CheckLabel, Hint, Message, Page, SourceEditor, Status, Title, TopBar, VerdictRow } from "./styledComponents";
import { useDocumentView } from "./useDocumentView";

type Props = { docId: string };

export default function DocumentView({ docId }: Props) {
  const view = useDocumentView(docId);
  const text = useTextSettings();
  const { doc, popup } = view;
  const claims = doc?.claims ?? [];
  const renderKey = `${doc?.markdown.length ?? 0}:${[...view.hidden].join(",")}:${view.draft === null}`;
  const evidence = useEvidence(view.contentRef, doc?.markdown ?? "", claims, view.showVerdicts && view.draft === null, renderKey);

  if (view.missing || !doc) {
    return (
      <AppShell currentDocId={docId}>
        <Message>{view.missing ? t.reader.notFound : t.reader.loading}</Message>
      </AppShell>
    );
  }

  const isActive = (index: number) => !!popup && index >= popup.selection.start && index <= popup.selection.end;
  const sectionKeys = new Set(view.headings.filter((h) => h.end > h.index).map((h) => h.key));

  const tools = (
    <>
      <FilePanel key={doc.id} doc={doc} onSaved={view.replaceDoc} />
      <Outline
        headings={view.headings}
        collapsed={view.collapsed}
        hidden={view.hidden}
        onToggle={view.toggleSection}
        onJump={view.jumpTo}
        onCollapseAll={view.collapseAll}
        onExpandAll={view.expandAll}
      />
      <PanelSection>
        <PanelHeading>
          <Icon name="search" />
          {t.research.heading}
        </PanelHeading>
        <PanelText>{t.research.hint}</PanelText>
        {claims.length > 0 && (
          <>
            <VerdictRow aria-label={t.research.claims}>
              <Pill $tone="success">{t.evidence.supported} {claims.filter((c) => c.verdict === "supported").length}</Pill>
              <Pill $tone="danger">{t.evidence.contradicted} {claims.filter((c) => c.verdict === "contradicted").length}</Pill>
              <Pill $tone="warning">{t.evidence.unresolved} {claims.filter((c) => c.verdict === "unresolved").length}</Pill>
            </VerdictRow>
            <CheckLabel>
              <input type="checkbox" name="showVerdicts" checked={view.showVerdicts} onChange={(e) => view.setShowVerdicts(e.target.checked)} />
              {t.research.highlights}
            </CheckLabel>
          </>
        )}
        <PanelButton type="button" $primary onClick={view.startResearch} disabled={view.researching || view.draft !== null || !!popup}>
          <Icon name="sparkles" size={14} />
          {t.research.button}
        </PanelButton>
      </PanelSection>
    </>
  );

  const popupKey = popup ? `ask:${popup.selection.start}:${popup.selection.text}` : "";
  const side = popup ? (
    <AskPopup
      key={popupKey}
      request={popup}
      document={doc.markdown}
      passage={view.passage}
      onClose={view.closePopup}
      onReplace={view.replacePassage}
      onInsertNote={view.insertNote}
    />
  ) : view.research ? (
    <ResearchPanel
      key={view.research.passage}
      document={doc.markdown}
      passage={view.research.passage || undefined}
      onAccept={view.acceptResearch}
      onClose={view.closeResearch}
    />
  ) : null;

  return (
    <AppShell currentDocId={docId} tools={tools} side={side} sideKey={popup ? popupKey : `research:${view.research?.passage ?? ""}`}>
      <Page>
        <TopBar>
          <BarButton onClick={() => navigate({ name: "home" })}>{t.reader.back}</BarButton>
          <Title>{doc.title}</Title>
          {view.saving && <Status>{t.reader.saving}</Status>}
          <TextSettings settings={text} />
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
        <Article $scale={text.scale} $font={text.font} ref={view.contentRef} onMouseUp={view.handleMouseUp} {...evidence.handlers}>
          {view.draft === null ? (
            view.blocks
              .filter((b) => !view.hidden.has(b.index))
              .map((b) => (
                <MarkdownBlock
                  key={`${b.index}:${b.raw}`}
                  block={b}
                  active={isActive(b.index)}
                  collapsible={sectionKeys.has(b.raw)}
                  collapsed={view.collapsed.has(b.raw)}
                  onToggle={view.toggleSection}
                />
              ))
          ) : (
            <SourceEditor
              aria-label={t.reader.edit}
              value={view.draft}
              onChange={(e) => view.setDraft(e.target.value)}
            />
          )}
        </Article>
        {/* The ask panel is docked, so a new selection may start a new question. No selection edits while research runs, accepting it would overwrite them. */}
        {view.selection && !view.researching && (
          <SelectionToolbar
            top={view.selection.top}
            left={view.selection.left}
            onAsk={() => view.openPopup("ask")}
            onSimplify={() => view.openPopup("simplify")}
            onFactCheck={view.factCheck}
          />
        )}
        {evidence.card && (
          <EvidenceCard
            evidence={evidence.card.evidence}
            top={evidence.card.top}
            left={evidence.card.left}
            onClose={evidence.close}
            onMouseEnter={evidence.keep}
            onMouseLeave={evidence.hideSoon}
          />
        )}
      </Page>
    </AppShell>
  );
}
