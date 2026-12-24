import { Fragment, useCallback } from "react";
import AppShell from "../../components/app_shell/page";
import {
  Button, Chip, Count, Dot, HeaderTitle, InfoList, SectionBody, SectionHeader, SectionTitle, Sep, SideSection, Status,
} from "../../components/app_shell/styledComponents";
import MarkdownBlock from "../../components/markdown_block/page";
import { t } from "../../I18n";
import type { Verdict } from "../../lib/api";
import { blockKeys } from "../../lib/blocks";
import ChatPanel from "../chat_panel/page";
import EditPanel from "../edit_panel/page";
import type { EditScope } from "../edit_panel/types";
import { usePanelPlacement } from "../edit_panel/usePanelPlacement";
import EvidenceCard from "../evidence_card/page";
import { useEvidence } from "../evidence_card/useEvidence";
import ExportMenu from "../export_menu/page";
import LineReadingView from "../line_reading/page";
import { useLineReading } from "../line_reading/useLineReading";
import Outline from "../outline/page";
import ResearchBanner from "../research_banner/page";
import RunControl from "../run_control/page";
import SelectionToolbar from "../selection_toolbar/page";
import StatusControl from "../status_control/page";
import TextSettings from "../text_settings/page";
import { useTextSettings } from "../text_settings/useTextSettings";
import { Article, CheckLabel, Message, Sheet, SourceEditor, VerdictCount, Viewport } from "./styledComponents";
import { useDocumentView } from "./useDocumentView";

type Props = { docId: string };

const VERDICTS: Verdict[] = ["supported", "contradicted", "unresolved"];
/** Templates whose documents can be handed to Claude Code. */
const IMPLEMENTABLE = new Set(["prd", "prd-multi-repo"]);

export default function DocumentView({ docId }: Props) {
  const view = useDocumentView(docId);
  const text = useTextSettings();
  const { doc, popup } = view;
  const claims = doc?.claims ?? [];
  const renderKey = `${doc?.markdown.length ?? 0}:${[...view.hidden].join(",")}:${view.draft === null}`;
  const evidence = useEvidence(view.contentRef, doc?.markdown ?? "", claims, view.showVerdicts && view.draft === null, renderKey);
  const reading = useLineReading({
    contentRef: view.contentRef,
    enabled: view.draft === null,
    layoutKey: `${text.scale}:${text.font}:${renderKey}`,
  });
  const { contentRef, editAnchor } = view;
  const panelKey = `${text.scale}:${text.font}:${[...view.hidden].join(",")}:${view.draft === null}:${doc?.markdown ?? ""}`;
  const { place, focusPassage } = usePanelPlacement(contentRef, editAnchor, panelKey, text.scale);
  /** Marks what the chosen scope covers, again whenever the blocks are rendered anew. */
  const highlight = useCallback(
    (scope: EditScope) => {
      if (!editAnchor) return () => {};
      const whole = scope === "section" && editAnchor.headingIndex !== null;
      const from = whole ? editAnchor.headingIndex! : editAnchor.blockIndex;
      const to = whole ? (editAnchor.sectionEnd ?? from) : from;
      const marked = [...(contentRef.current?.querySelectorAll<HTMLElement>("[data-block-index]") ?? [])].filter((el) => {
        const index = Number(el.dataset.blockIndex);
        return index >= from && index <= to;
      });
      marked.forEach((el) => (el.dataset.editTarget = ""));
      return () => marked.forEach((el) => delete el.dataset.editTarget);
    },
    // panelKey stands for the rendered blocks the marks are put on.
    [editAnchor, contentRef, panelKey],
  );
  const closeEdit = () => {
    focusPassage();
    view.closeEdit();
  };

  if (view.missing || !doc) {
    return (
      <AppShell currentDocId={docId} title={<HeaderTitle>{t.header.noDoc}</HeaderTitle>}>
        <Message>{view.missing ? t.reader.notFound : t.reader.loading}</Message>
      </AppShell>
    );
  }

  const sectionKeys = new Set(view.sections.filter((h) => h.end > h.index).map((h) => h.key));
  const keys = blockKeys(view.blocks);
  const editing = view.draft !== null;

  const title = (
    <>
      <HeaderTitle title={doc.filePath}>{doc.title}</HeaderTitle>
      {view.template && (
        <Chip title={`${t.header.templateChip}${view.template.id}.md`}>
          <Dot />
          {view.template.name}
        </Chip>
      )}
      <StatusControl docId={docId} onDocChanged={view.replaceDoc} />
      {view.saving && <Status>{t.reader.saving}</Status>}
    </>
  );

  const actions = (
    <>
      {editing ? (
        <>
          <Button $size="small" onClick={view.cancelEdit}>
            {t.reader.cancel}
          </Button>
          <Button $size="small" $primary onClick={view.commitEdit}>
            {t.reader.doneEditing}
          </Button>
        </>
      ) : (
        <>
          <Button $size="small" onClick={view.undo} disabled={!view.canUndo} title={t.reader.undoTitle}>
            {t.reader.undo}
          </Button>
          <Button $size="small" onClick={view.startEdit}>
            {t.reader.edit}
          </Button>
          <Button $size="small" onClick={view.startResearch} disabled={view.researching} title={t.reader.researchTitle}>
            {t.reader.research}
          </Button>
          <Button $size="small" onClick={reading.toggle} aria-pressed={reading.active} title={t.reading.title}>
            {t.reading.button}
          </Button>
          {IMPLEMENTABLE.has(doc.template ?? "") && <RunControl key={doc.id} doc={doc} />}
          <ExportMenu doc={doc} onSaved={view.replaceDoc} />
        </>
      )}
      <Sep />
      <TextSettings settings={text} />
    </>
  );

  const tools = (
    <>
      <Outline
        headings={view.sections}
        collapsed={view.collapsed}
        hidden={view.hidden}
        onToggle={view.toggleSection}
        onJump={view.jumpTo}
        onCollapseAll={view.collapseAll}
        onExpandAll={view.expandAll}
      />
      <SideSection>
        <SectionHeader>
          <SectionTitle>{t.research.heading}</SectionTitle>
          <Count>
            {claims.length} {t.research.claims}
          </Count>
        </SectionHeader>
        <SectionBody>
          <CheckLabel>
            <input type="checkbox" name="showVerdicts" checked={view.showVerdicts} onChange={(e) => view.setShowVerdicts(e.target.checked)} />
            {t.research.highlights}
          </CheckLabel>
          <InfoList aria-label={t.research.heading}>
            {VERDICTS.map((v) => (
              <Fragment key={v}>
                <dt>{t.evidence[v]}</dt>
                <VerdictCount $verdict={v}>{claims.filter((c) => c.verdict === v).length}</VerdictCount>
              </Fragment>
            ))}
          </InfoList>
        </SectionBody>
      </SideSection>
    </>
  );

  const chat = (
    <ChatPanel
      document={doc.markdown}
      docTitle={doc.title}
      selection={view.selectionChat}
      tab={view.chatTab}
      onTab={view.setChatTab}
      onCloseSelection={view.closePopup}
      onApplyPassage={view.replacePassage}
      onInsertPassageNote={view.insertNote}
      onApplyDocument={view.applyDocument}
      onInsertDocumentNote={view.insertDocumentNote}
      zoom={text.chat}
    />
  );

  const page = (
    <Viewport data-reader-viewport>
      <Sheet $gutter={place.mode === "anchored"}>
        {editAnchor && (
          <EditPanel
            key={editAnchor.id}
            docId={docId}
            anchor={editAnchor}
            place={place}
            highlight={highlight}
            onDocChanged={view.replaceDoc}
            onClose={closeEdit}
          />
        )}
        <Article
          $scale={text.scale}
          $font={text.font}
          $dim={reading.active}
          ref={view.contentRef}
          onMouseUp={view.handleMouseUp}
          {...evidence.handlers}
        >
          {editing ? (
            <SourceEditor aria-label={t.reader.edit} value={view.draft ?? ""} onChange={(e) => view.setDraft(e.target.value)} />
          ) : (
            view.blocks
              .filter((b) => !view.hidden.has(b.index))
              .map((b) => (
                <MarkdownBlock
                  key={keys[b.index]}
                  block={b}
                  collapsible={sectionKeys.has(b.raw)}
                  collapsed={view.collapsed.has(b.raw)}
                  onToggle={view.toggleSection}
                />
              ))
          )}
        </Article>
      </Sheet>
      <LineReadingView reading={reading} container={view.contentRef} scale={text.scale} font={text.font} />
      {/* No selection edits while research runs, accepting it would overwrite them. */}
      {view.selection && !view.researching && (
        <SelectionToolbar
          top={view.selection.top}
          left={view.selection.left}
          onAsk={() => view.openPopup("ask")}
          onSimplify={() => view.openPopup("simplify")}
          onFactCheck={view.factCheck}
          onEdit={view.openEdit}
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
    </Viewport>
  );

  return (
    <AppShell currentDocId={docId} title={title} actions={actions} tools={tools} chat={chat} chatKey={view.chatKey}>
      {view.research ? (
        <ResearchBanner
          key={view.research.passage}
          document={doc.markdown}
          passage={view.research.passage || undefined}
          onAccept={view.acceptResearch}
          onClose={view.closeResearch}
        >
          {page}
        </ResearchBanner>
      ) : (
        page
      )}
    </AppShell>
  );
}
