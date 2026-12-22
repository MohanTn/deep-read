import { useEffect, useLayoutEffect, useRef } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { Doc } from "../../lib/api";
import {
  Actions, Diff, DiffSide, Dock, ErrorText, Heading, Instruction, Notes, Panel, ScopeGroup, SideLabel, Spacer, Status,
} from "./styledComponents";
import type { EditAnchor, EditScope, PanelPlace } from "./types";
import { useEditPanel } from "./useEditPanel";

type Props = {
  docId: string;
  anchor: EditAnchor;
  /** Where to sit, the fallback at the top of the page when the passage is not measured. */
  place?: PanelPlace;
  /** Marks the passage a scope covers, returns the way to unmark it. */
  highlight?: (scope: EditScope) => () => void;
  /** Called with the document after an edit or an undo, so the page shows it. */
  onDocChanged: (doc: Doc) => void;
  onClose: () => void;
};

const FALLBACK: PanelPlace = { mode: "fallback", top: 0, maxHeight: 0, lost: null, backToPassage: () => {} };

export default function EditPanel({ docId, anchor, place = FALLBACK, highlight, onDocChanged, onClose }: Props) {
  const edit = useEditPanel(docId, anchor, onDocChanged, onClose);
  const panel = useRef<HTMLElement>(null);
  const instruction = useRef<HTMLTextAreaElement>(null);
  const label = anchor.section ? `${t.editPanel.heading}: ${anchor.section}` : t.editPanel.heading;

  useLayoutEffect(() => highlight?.(edit.scope), [highlight, edit.scope]);

  // Focus moves into the panel without scrolling the page, and stays when a step removes the focused control.
  useEffect(() => instruction.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  }, [edit.phase]);
  const busy = edit.phase === "proposing" || edit.phase === "applying";
  const previewing = edit.phase === "ready" || edit.phase === "applying" || edit.phase === "applied";
  const scopes: { id: EditScope; label: string; disabled?: boolean }[] = [
    { id: "block", label: t.editPanel.block },
    { id: "section", label: t.editPanel.section, disabled: !edit.canUseSection },
    { id: "document", label: t.editPanel.document },
  ];

  return (
    <Dock $mode={place.mode}>
      {place.mode === "anchored" && <Spacer $height={place.top} />}
      <Panel
        ref={panel}
        role="dialog"
        tabIndex={-1}
        aria-label={label}
        $mode={place.mode}
        $maxHeight={place.maxHeight}
        onKeyDown={(e) => e.key === "Escape" && edit.discard()}
      >
        <Heading>{t.editPanel.heading}</Heading>
        {place.lost && (
          <Button $size="small" onClick={place.backToPassage}>
            {t.editPanel.backToPassage}
          </Button>
        )}
        {!previewing && (
          <>
            <ScopeGroup>
              <legend>{t.editPanel.scope}</legend>
              {scopes.map((s) => (
                <label key={s.id}>
                  <input type="radio" name="editScope" value={s.id} checked={edit.scope === s.id} disabled={s.disabled || busy} onChange={() => edit.setScope(s.id)} />
                  {s.label}
                </label>
              ))}
            </ScopeGroup>
            <Instruction
              aria-label={t.editPanel.instruction}
              placeholder={t.editPanel.placeholder}
              value={edit.instruction}
              disabled={busy}
              ref={instruction}
              onChange={(e) => edit.setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) edit.propose();
              }}
            />
          </>
        )}
        {edit.proposal && previewing && (
          <Diff role="group" aria-label={t.editPanel.heading}>
            {edit.proposal.operations.map((op, i) => (
              <Diff key={`${op.blockId}:${i}`}>
                {op.kind !== "insertAfter" && (
                  <DiffSide $side="before">
                    <SideLabel>{t.editPanel.before}</SideLabel>
                    <pre>{op.oldText}</pre>
                  </DiffSide>
                )}
                <DiffSide $side="after">
                  <SideLabel>{t.editPanel.after}</SideLabel>
                  <pre>{op.kind === "delete" ? t.editPanel.removed : op.newText}</pre>
                </DiffSide>
              </Diff>
            ))}
            {edit.proposal.notes.length > 0 && (
              <Notes aria-label={t.editPanel.related}>
                {edit.proposal.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </Notes>
            )}
          </Diff>
        )}
        {edit.phase === "proposing" && <Status role="status">{t.editPanel.proposing}</Status>}
        {edit.phase === "applying" && <Status role="status">{t.editPanel.applying}</Status>}
        {edit.phase === "applied" && <Status role="status">{t.editPanel.applied}</Status>}
        {edit.phase === "applied" && edit.outcome?.version && (
          <Status>{t.editPanel.version(edit.outcome.previousVersion, edit.outcome.version, edit.outcome.bump)}</Status>
        )}
        {edit.phase === "applied" && edit.outcome?.versionError && (
          <ErrorText role="alert">{`${t.editPanel.versionFailed} ${edit.outcome.versionError}`}</ErrorText>
        )}
        {edit.phase === "ready" && <Status>{t.editPanel.previewHint}</Status>}
        {edit.error && <ErrorText role="alert">{edit.error}</ErrorText>}
        <Actions>
          {!previewing && (
            <Button $size="small" $primary onClick={edit.propose} disabled={busy || !edit.instruction.trim()}>
              {t.editPanel.propose}
            </Button>
          )}
          {edit.phase === "ready" && (
            <Button $size="small" $primary onClick={edit.apply}>
              {t.editPanel.apply}
            </Button>
          )}
          {edit.phase === "applied" && (
            <Button $size="small" onClick={edit.undo}>
              {t.editPanel.undo}
            </Button>
          )}
          <Button $size="small" onClick={edit.discard} disabled={edit.phase === "applying"}>
            {edit.phase === "applied" ? t.editPanel.close : t.editPanel.discard}
          </Button>
        </Actions>
      </Panel>
    </Dock>
  );
}
