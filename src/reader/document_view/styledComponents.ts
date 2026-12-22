import styled from "styled-components";
import type { Verdict } from "../../lib/api";
import { PANEL_GAP, PANEL_WIDTH } from "../../lib/panelAnchor";
import type { ReaderFont } from "../text_settings/useTextSettings";

/** The page column's scroll area. Floating toolbars and cards are positioned inside it. */
export const Viewport = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  @media print {
    overflow: visible;
  }
`;

/** The whole scrolling page. It gives the anchored edit panel its height, and a gutter to sit in. */
export const Sheet = styled.div<{ $gutter: boolean }>`
  position: relative;
  padding-right: ${({ $gutter }) => ($gutter ? PANEL_WIDTH + PANEL_GAP : 0)}px;
  @media print {
    padding-right: 0;
  }
`;

/** Fills whatever width the side panels leave, the padding scales with it. Zoom and font are CSS variables. */
type ArticleProps = { $scale: number; $font: ReaderFont; $dim?: boolean };

/** In line reading mode the page is only dimmed, nothing about its layout changes. */
export const Article = styled.article<ArticleProps>`
  --reader-scale: ${({ $scale }) => $scale};
  --reader-font: ${({ theme, $font }) => theme.fonts[$font]};
  position: relative;
  width: 100%;
  padding: 28px clamp(20px, 5%, 64px) 72px;
  ${({ $dim }) => $dim && "opacity: 0.3;"}
  /* The passage being edited: a tint and a left bar, drawn without moving any text. */
  [data-edit-target] {
    background-color: ${({ theme }) => theme.colors.selectedBg};
    box-shadow: -8px 0 0 ${({ theme }) => theme.colors.selectedBg}, -11px 0 0 ${({ theme }) => theme.colors.accent};
  }
  @media print {
    padding: 0;
  }
`;

export const SourceEditor = styled.textarea`
  width: 100%;
  min-height: 70vh;
  padding: 12px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.insetBg};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: calc(13px * var(--reader-scale, 1));
  line-height: 1.5;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Message = styled.p`
  display: grid;
  place-items: center;
  height: 100%;
  margin: 0;
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 14px;
`;

export const CheckLabel = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 12px;
  input {
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const VerdictCount = styled.dd<{ $verdict: Verdict }>`
  && {
    color: ${({ theme, $verdict }) => ({ supported: theme.colors.ok, contradicted: theme.colors.bad, unresolved: theme.colors.warn })[$verdict]};
  }
`;
