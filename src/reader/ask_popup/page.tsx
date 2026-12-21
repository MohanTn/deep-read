import { useEffect } from "react";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import type { PopupRequest } from "../document_view/types";
import {
  Body, Button, ErrorText, Footer, Form, Header, Heading, Input, Muted, Panel, Preview, PreviewHeading,
  Question, Quote, Row, TurnBlock,
} from "./styledComponents";
import { useAskPopup } from "./useAskPopup";

type Props = {
  request: PopupRequest;
  document: string;
  passage: string;
  onClose: () => void;
  onReplace: (markdown: string) => void;
  onInsertNote: (markdown: string) => void;
};

export default function AskPopup({ request, document, passage, onClose, onReplace, onInsertNote }: Props) {
  const popup = useAskPopup({ request, document, passage });
  const busy = popup.phase !== "idle";
  const hasAnswers = popup.turns.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Panel role="dialog" aria-label={t.popup.title}>
      <Header>
        <Heading>{t.popup.title}</Heading>
        <Button onClick={onClose}>{t.popup.close}</Button>
      </Header>
      <Body>
        <Quote>{request.selection.text}</Quote>
        {popup.turns.map((turn, i) => (
          <TurnBlock key={i}>
            <Question>{turn.question}</Question>
            <MarkdownView markdown={turn.answer} />
          </TurnBlock>
        ))}
        {popup.pending && (
          <TurnBlock>
            <Question>{popup.pending.question}</Question>
            {popup.pending.answer ? <MarkdownView markdown={popup.pending.answer} /> : <Muted>{t.popup.thinking}</Muted>}
          </TurnBlock>
        )}
        {popup.error && (
          <ErrorText role="alert">
            {t.popup.errorPrefix} {popup.error}
          </ErrorText>
        )}
        {popup.preview !== null && (
          <Preview aria-label={t.popup.previewHeading}>
            <PreviewHeading>{t.popup.previewHeading}</PreviewHeading>
            {popup.preview ? <MarkdownView markdown={popup.preview} /> : <Muted>{t.popup.merging}</Muted>}
            <Row>
              <Button onClick={popup.discardPreview} disabled={busy}>
                {t.popup.reject}
              </Button>
              <Button $primary onClick={() => popup.preview && onReplace(popup.preview)} disabled={busy || !popup.preview}>
                {t.popup.accept}
              </Button>
            </Row>
          </Preview>
        )}
      </Body>
      <Footer>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            popup.submit();
          }}
        >
          <Input
            aria-label={t.popup.questionLabel}
            placeholder={hasAnswers ? t.popup.followupPlaceholder : t.popup.questionPlaceholder}
            value={popup.input}
            autoFocus
            onChange={(e) => popup.setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                popup.submit();
              }
            }}
          />
          {busy ? (
            <Button type="button" onClick={popup.stop}>
              {t.popup.stop}
            </Button>
          ) : (
            <Button $primary type="submit" disabled={!popup.input.trim()}>
              {t.popup.send}
            </Button>
          )}
        </Form>
        <Row>
          <Button onClick={() => onInsertNote(popup.note)} disabled={busy || !hasAnswers}>
            {t.popup.insertNote}
          </Button>
          <Button $primary onClick={popup.merge} disabled={busy || !hasAnswers}>
            {t.popup.merge}
          </Button>
        </Row>
      </Footer>
    </Panel>
  );
}
