import { useEffect } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { Doc } from "../../lib/api";
import { Actions, Box, Message, PathInput, PathText, Title } from "./styledComponents";
import { useSaveAs } from "./useSaveAs";

type Props = { doc: Doc; onSaved: (doc: Doc) => void; onClose: () => void };

/** "Save as…" from the Export menu: a path box that writes the markdown to disk on this machine. */
export default function SaveAs({ doc, onSaved, onClose }: Props) {
  const file = useSaveAs(doc, onSaved);
  const { status } = file;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Box
      aria-label={t.saveAs.title}
      onSubmit={(e) => {
        e.preventDefault();
        file.save();
      }}
    >
      <Title>{t.saveAs.title}</Title>
      <PathInput
        aria-label={t.saveAs.label}
        placeholder={t.saveAs.placeholder}
        value={file.path}
        spellCheck={false}
        autoFocus
        onChange={(e) => file.setPath(e.target.value)}
      />
      {status.kind === "exists" ? (
        <>
          <Message role="alert">
            <PathText>{status.path}</PathText> {t.saveAs.exists}
          </Message>
          <Actions>
            <Button $size="small" $primary onClick={() => file.save(true)}>
              {t.saveAs.overwrite}
            </Button>
            <Button $size="small" onClick={file.cancelOverwrite}>
              {t.saveAs.cancel}
            </Button>
          </Actions>
        </>
      ) : (
        <Actions>
          <Button $size="small" $primary type="submit" disabled={status.kind === "saving" || !file.path.trim()}>
            {status.kind === "saving" ? t.saveAs.saving : t.saveAs.save}
          </Button>
          <Button $size="small" onClick={onClose}>
            {t.saveAs.cancel}
          </Button>
        </Actions>
      )}
      {status.kind === "saved" && (
        <Message role="status">
          {t.saveAs.saved} <PathText>{status.path}</PathText>
        </Message>
      )}
      {status.kind === "error" && (
        <Message role="alert" $tone="bad">
          {status.message}
        </Message>
      )}
    </Box>
  );
}
