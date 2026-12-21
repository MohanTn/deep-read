import { InfoList, PanelButton, PanelHeading, PanelSection, PanelText, Pill } from "../../components/app_shell/styledComponents";
import Icon from "../../components/icon/page";
import { t } from "../../I18n";
import type { Doc } from "../../lib/api";
import { ErrorText, Form, Notice, PathInput, PathText } from "./styledComponents";
import { useFilePanel } from "./useFilePanel";

type Props = { doc: Doc; onSaved: (doc: Doc) => void };

export default function FilePanel({ doc, onSaved }: Props) {
  const file = useFilePanel(doc, onSaved);
  const { status } = file;

  return (
    <PanelSection aria-label={t.file.heading}>
      <PanelHeading>
        <Icon name="fileText" />
        {t.file.heading}
      </PanelHeading>
      <InfoList>
        <dt>{t.file.path}</dt>
        <dd>{doc.filePath ? <PathText>{doc.filePath}</PathText> : <Pill $tone="warning">{t.file.none}</Pill>}</dd>
        {doc.storePath && (
          <>
            <dt>{t.file.stored}</dt>
            <dd>
              <PathText>{doc.storePath}</PathText>
            </dd>
          </>
        )}
      </InfoList>
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          file.save();
        }}
      >
        <PathInput
          aria-label={t.file.saveAsLabel}
          placeholder={t.file.saveAsPlaceholder}
          value={file.path}
          spellCheck={false}
          onChange={(e) => file.setPath(e.target.value)}
        />
        <PanelButton type="submit" $primary disabled={status.kind === "saving" || !file.path.trim()}>
          <Icon name="save" size={14} />
          {status.kind === "saving" ? t.file.saving : t.file.saveAs}
        </PanelButton>
      </Form>
      {status.kind === "exists" && (
        <Notice role="alert">
          <span>
            <PathText>{status.path}</PathText> {t.file.exists}
          </span>
          <PanelButton type="button" $primary onClick={() => file.save(true)}>
            {t.file.overwrite}
          </PanelButton>
          <PanelButton type="button" onClick={file.cancelOverwrite}>
            {t.file.cancel}
          </PanelButton>
        </Notice>
      )}
      {status.kind === "saved" && (
        <PanelText role="status">
          {t.file.saved} <PathText>{status.path}</PathText>
        </PanelText>
      )}
      {status.kind === "error" && <ErrorText role="alert">{status.message}</ErrorText>}
    </PanelSection>
  );
}
