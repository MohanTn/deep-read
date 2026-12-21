import { useEffect, useRef } from "react";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import { Body, Button, ErrorText, Footer, Header, Heading, Muted, Panel, Preview, PreviewHeading, Row } from "../ask_popup/styledComponents";
import type { ResearchResult } from "../../lib/research";
import { Log, SubHeading } from "./styledComponents";
import { useResearchPanel } from "./useResearchPanel";

type Props = {
  document: string;
  /** Set for a fact-check of a selected passage. */
  passage?: string;
  onAccept: (result: ResearchResult) => void;
  onClose: () => void;
};

export default function ResearchPanel({ document, passage, onAccept, onClose }: Props) {
  const research = useResearchPanel(document, passage);
  const title = passage ? t.research.scopedTitle : t.research.title;
  const running = research.phase === "running";
  const logRef = useRef<HTMLPreElement>(null);

  // Keep the newest progress line in view while the log streams in.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [research.log]);

  useEffect(() => {
    if (running) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, onClose]);

  return (
    <Panel role="dialog" aria-label={title}>
      <Header>
        <Heading>{title}</Heading>
        {running ? (
          <Button onClick={research.stop}>{t.research.stop}</Button>
        ) : (
          <Button onClick={onClose}>{t.research.close}</Button>
        )}
      </Header>
      <Body aria-busy={running}>
        {passage && (
          <Preview aria-label={t.research.passage}>
            <PreviewHeading>{t.research.passage}</PreviewHeading>
            <MarkdownView markdown={passage} />
          </Preview>
        )}
        {running && <Muted>{t.research.running}</Muted>}
        {research.log && (
          <>
            <SubHeading>{t.research.log}</SubHeading>
            <Log ref={logRef}>{research.log}</Log>
          </>
        )}
        {research.phase === "stopped" && <Muted>{t.research.stopped}</Muted>}
        {research.error && (
          <ErrorText role="alert">
            {t.research.errorPrefix} {research.error}
          </ErrorText>
        )}
        {research.result && (
          <>
            <SubHeading>{t.research.changes}</SubHeading>
            <MarkdownView markdown={research.result.changes} />
            <Preview aria-label={t.research.preview}>
              <PreviewHeading>{t.research.preview}</PreviewHeading>
              <MarkdownView markdown={research.result.document} />
            </Preview>
          </>
        )}
      </Body>
      {research.result && (
        <Footer>
          <Row>
            <Button onClick={onClose}>{t.research.discard}</Button>
            <Button $primary onClick={() => research.result && onAccept(research.result)}>
              {t.research.accept}
            </Button>
          </Row>
        </Footer>
      )}
    </Panel>
  );
}
