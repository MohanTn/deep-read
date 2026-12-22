import styled, { keyframes } from "styled-components";
import { BlockWrapper } from "../../components/markdown_block/styledComponents";
import type { ReaderFont } from "../text_settings/useTextSettings";
import { SIDE_PADDING } from "./useLineReading";

/**
 * The enlarged block. It reuses the page's own block typography, so a heading, code line or table row looks the same
 * as on the page, only larger. It is an overlay spanning the page column, so the page under it never moves.
 */
export const Focus = styled(BlockWrapper)<{ $scale: number; $font: ReaderFont; $magnification: number }>`
  --reader-scale: ${({ $scale }) => $scale};
  --reader-font: ${({ theme, $font }) => theme.fonts[$font]};
  && {
    font-size: calc(15px * var(--reader-scale, 1) * ${({ $magnification }) => $magnification} * var(--fit, 1));
  }
  position: absolute;
  left: 0;
  right: 0;
  z-index: 3;
  padding: 12px ${SIDE_PADDING}px;
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  border-block: 2px solid ${({ theme }) => theme.colors.accent};
  box-shadow: ${({ theme }) => theme.popShadow};
  overflow-wrap: anywhere;
  pointer-events: none;

  && > :is(h1, h2, h3, h4, h5, h6, p, li, blockquote, pre, table, figure) {
    margin: 0;
  }
  && > :is(h1, h2) {
    padding-bottom: 0;
    border-bottom: 0;
  }
  && > li {
    list-style: none;
  }
  && > pre {
    overflow: visible;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  && > table {
    max-width: 100%;
  }
  && :is(img, svg, iframe) {
    display: block;
    max-width: 100%;
    max-height: 60vh;
    height: auto;
    margin: 0 auto;
  }
  && > :is(figure, img, svg, iframe) {
    max-width: 100%;
  }
`;

/** An unseen Focus used to try a block's size. Fixed, so it never adds to the page's scroll height. */
export const Measurer = styled(Focus)`
  position: fixed;
  top: 0;
  left: 0;
  right: auto;
  visibility: hidden;
  /* Each try then lays out this box alone, not the whole document. */
  contain: layout style;
`;

/** Read by screen readers only. */
export const Announce = styled.div`
  position: fixed;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const fade = keyframes`
  0%, 75% { opacity: 1; }
  100% { opacity: 0; }
`;

/** Always mounted, so a screen reader announces each hint that appears inside it once. */
export const Live = styled.div`
  position: fixed;
  bottom: 24px;
  left: 50%;
  z-index: 5;
  max-width: min(90vw, 640px);
  transform: translateX(-50%);
  pointer-events: none;
`;

/** Key hint and short messages, remounted per message so the fade restarts. */
export const Hint = styled.div`
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(4)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  background: ${({ theme }) => theme.colors.raisedBg};
  box-shadow: ${({ theme }) => theme.popShadow};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  animation: ${fade} 4s linear forwards;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  @media print {
    display: none;
  }
`;
