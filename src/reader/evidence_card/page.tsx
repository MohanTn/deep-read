import { t } from "../../I18n";
import type { Verdict as VerdictName } from "../../lib/api";
import { Card, CiteNumber, CloseButton, Note, Quote, Source, SourceTitle, Spacer, TopRow, Verdict } from "./styledComponents";

export type Evidence = {
  /** Set for a clicked claim. */
  verdict?: VerdictName;
  note?: string;
  quote?: string;
  /** Set for a hovered citation, the [n] it shows. */
  number?: number;
  title?: string;
  url?: string;
  site?: string;
};

type Props = {
  evidence: Evidence;
  top: number;
  left: number;
  onClose: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

/** Popover with the verdict, the quote and the source behind a claim or a citation. */
export default function EvidenceCard({ evidence, top, left, onClose, onMouseEnter, onMouseLeave }: Props) {
  const { verdict, note, quote, number, title, url, site } = evidence;
  return (
    <Card role="dialog" aria-label={t.evidence.label} $top={top} $left={left} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
      <TopRow>
        {verdict && <Verdict $verdict={verdict}>{t.evidence[verdict]}</Verdict>}
        {number !== undefined && <CiteNumber>[{number}]</CiteNumber>}
        <Spacer />
        <CloseButton type="button" aria-label={t.evidence.close} onClick={onClose}>
          ×
        </CloseButton>
      </TopRow>
      {quote && <Quote>{quote}</Quote>}
      {note && <Note>{note}</Note>}
      {url ? (
        <Source>
          <SourceTitle href={url} target="_blank" rel="noopener noreferrer" title={t.evidence.openSource}>
            {title ?? url}
          </SourceTitle>
          {" · "}
          {site || hostOf(url)}
        </Source>
      ) : (
        verdict && <Note>{t.evidence.noSource}</Note>
      )}
    </Card>
  );
}
