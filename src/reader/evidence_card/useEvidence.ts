import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from "react";
import type { Claim, Verdict } from "../../lib/api";
import { parseReferences } from "../../lib/research";
import { findTextRanges } from "../../lib/textRanges";
import type { Evidence } from "./page";

type Placed = { evidence: Evidence; top: number; left: number; pinned: boolean };
type Located = { range: Range; claim: Claim };

const VERDICTS: Verdict[] = ["supported", "contradicted", "unresolved"];
const CITATION_TEXT = /^\[(\d+)\]$/;
const CARD_WIDTH = 280;
const HIDE_DELAY = 200;

/** Highlight names, styled in GlobalStyle with ::highlight(). */
export const highlightName = (verdict: Verdict) => `dr-${verdict}`;

const hitsPoint = (range: Range, x: number, y: number) =>
  typeof range.getClientRects === "function" &&
  [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);

/**
 * Card position under an element or point, in the coordinates of the scrolling page column
 * the card is rendered in, kept inside that column.
 */
function below(rect: { left: number; bottom: number }, content: HTMLElement | null) {
  const viewport = content?.closest<HTMLElement>("[data-reader-viewport]");
  const box = viewport?.getBoundingClientRect() ?? { top: 0, left: 0 };
  const width = viewport?.clientWidth || window.innerWidth;
  const left = rect.left - box.left + (viewport?.scrollLeft ?? 0);
  return {
    top: rect.bottom - box.top + (viewport?.scrollTop ?? 0) + 6,
    left: Math.max(12, Math.min(left, width - CARD_WIDTH - 12)),
  };
}

/**
 * Paints research verdicts over the rendered document with the CSS Custom Highlight API,
 * opens the evidence for a clicked claim, and previews a citation's source on hover.
 */
export function useEvidence(
  contentRef: RefObject<HTMLElement | null>,
  markdown: string,
  claims: Claim[],
  enabled: boolean,
  /** Changes whenever the rendered blocks change (collapse, edits), so ranges are found again. */
  renderKey: string,
) {
  const [card, setCard] = useState<Placed | null>(null);
  const located = useRef<Located[]>([]);
  const hideTimer = useRef<number | undefined>(undefined);
  const refs = useMemo(() => parseReferences(markdown).refs, [markdown]);

  useEffect(() => {
    const root = contentRef.current;
    const registry = typeof CSS !== "undefined" ? CSS.highlights : undefined;
    located.current = [];
    if (!root || !enabled || claims.length === 0) return;
    located.current = claims.flatMap((claim) => findTextRanges(root, claim.text).map((range) => ({ range, claim })));
    if (!registry || typeof Highlight === "undefined") return;
    for (const verdict of VERDICTS) {
      const ranges = located.current.filter((l) => l.claim.verdict === verdict).map((l) => l.range);
      registry.set(highlightName(verdict), new Highlight(...ranges));
    }
    return () => VERDICTS.forEach((v) => registry.delete(highlightName(v)));
  }, [contentRef, claims, enabled, renderKey]);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  useEffect(() => {
    if (!card?.pinned) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCard(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card?.pinned]);

  const keep = () => window.clearTimeout(hideTimer.current);
  const hideSoon = () => {
    keep();
    hideTimer.current = window.setTimeout(() => setCard((c) => (c?.pinned ? c : null)), HIDE_DELAY);
  };

  /** Click on highlighted claim text opens its verdict. Ignored while the user is selecting text. */
  const onClick = (e: MouseEvent) => {
    if (!enabled || (e.target as Element).closest("a, button")) return;
    if (!window.getSelection()?.isCollapsed) return;
    const hit = located.current.find((l) => hitsPoint(l.range, e.clientX, e.clientY));
    if (!hit) return;
    const { claim } = hit;
    const ref = claim.url ? refs.find((r) => r.url === claim.url) : undefined;
    keep();
    setCard({
      evidence: { verdict: claim.verdict, quote: claim.quote, note: claim.note, url: claim.url, title: ref?.title, site: ref?.detail },
      ...below({ left: e.clientX - 24, bottom: e.clientY + 8 }, contentRef.current),
      pinned: true,
    });
  };

  /** Hovering a [n] citation link previews its reference and the evidence for the claim next to it. */
  const onMouseOver = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a");
    const match = link && CITATION_TEXT.exec(link.textContent?.trim() ?? "");
    if (!link || !match) return;
    if (card?.pinned) return;
    const url = link.getAttribute("href") ?? "";
    const ref = refs.find((r) => r.url === url) ?? refs.find((r) => r.n === Number(match[1]));
    const block = link.closest("[data-block-index]");
    const claim = located.current.find((l) => l.claim.url === url && block?.contains(l.range.commonAncestorContainer))?.claim;
    keep();
    setCard({
      evidence: { number: Number(match[1]), url, title: ref?.title, site: ref?.detail, quote: claim?.quote, verdict: claim?.verdict },
      ...below(link.getBoundingClientRect(), contentRef.current),
      pinned: false,
    });
  };

  const onMouseOut = (e: MouseEvent) => {
    if ((e.target as Element).closest("a") && !card?.pinned) hideSoon();
  };

  return {
    card,
    close: () => setCard(null),
    keep,
    hideSoon: () => !card?.pinned && hideSoon(),
    handlers: { onClick, onMouseOver, onMouseOut },
  };
}
