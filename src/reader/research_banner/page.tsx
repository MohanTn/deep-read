import type { ReactNode } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import type { ResearchResult } from "../../lib/research";
import { Bar, Review, ReviewDoc, ReviewHeading, Spacer, Text } from "./styledComponents";
import { useResearch } from "./useResearch";

type Props = {
  document: string;
  /** Set for a fact-check of a selected passage. */
  passage?: string;
  onAccept: (result: ResearchResult) => void;
  onClose: () => void;
  /** The document page, replaced by the corrections while they are reviewed. */
  children: ReactNode;
};

/** Deep research runs and reports in a banner above the page, with the review in the page column. */
export default function ResearchBanner({ document, passage, onAccept, onClose, children }: Props) {
  const research = useResearch(document, passage);
  const { result } = research;

  return (
    <>
      <Bar role="status" aria-live="polite" aria-busy={research.phase === "running"}>
        {research.phase === "running" && (
          <>
            <Text>
              <b>{passage ? t.research.scopedRunning : t.research.running}</b> {research.lastLine || t.research.starting}
            </Text>
            <Spacer />
            <Button $size="small" onClick={research.stop}>
              {t.research.stop}
            </Button>
          </>
        )}
        {research.phase === "done" && result && (
          <>
            <Text>
              <b>{passage ? t.research.scopedFinished : t.research.finished}</b> {t.research.summary(research.corrections, research.unresolved, research.sources)}
            </Text>
            <Spacer />
            <Button $size="small" $active={research.reviewing} onClick={research.toggleReview}>
              {research.reviewing ? t.research.hideReview : t.research.review}
            </Button>
            <Button $size="small" $primary onClick={() => onAccept(result)}>
              {t.research.accept}
            </Button>
            <Button $size="small" onClick={onClose}>
              {t.research.discard}
            </Button>
          </>
        )}
        {(research.phase === "stopped" || research.phase === "error") && (
          <>
            <Text $tone={research.phase === "error" ? "bad" : undefined}>
              {research.phase === "error" ? `${t.research.errorPrefix} ${research.error}` : t.research.stopped}
            </Text>
            <Spacer />
            <Button $size="small" onClick={onClose}>
              {t.research.dismiss}
            </Button>
          </>
        )}
      </Bar>
      {research.reviewing && result ? (
        <Review aria-label={t.research.review}>
          <ReviewDoc>
            <ReviewHeading>{t.research.changes}</ReviewHeading>
            <MarkdownView markdown={result.changes} />
            <ReviewHeading>{t.research.preview}</ReviewHeading>
            <MarkdownView markdown={result.document} />
          </ReviewDoc>
        </Review>
      ) : (
        children
      )}
    </>
  );
}
