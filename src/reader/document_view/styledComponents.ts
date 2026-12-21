import styled from "styled-components";
import type { Verdict } from "../../lib/api";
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

/** Fills whatever width the side panels leave, the padding scales with it. Zoom and font are CSS variables. */
type ArticleProps = { $scale: number; $font: ReaderFont; $dim?: boolean; $column?: number };

/**
 * In line reading mode the page is dimmed and the text column narrows to `$column` px, centred.
 * The width goes through attrs because it follows the window size, a class per width would pile up.
 */
export const Article = styled.article.attrs<ArticleProps>(({ $column }) => ({
  style: $column ? { maxWidth: `${$column}px` } : undefined,
}))<ArticleProps>`
  --reader-scale: ${({ $scale }) => $scale};
  --reader-font: ${({ theme, $font }) => theme.fonts[$font]};
  position: relative;
  width: 100%;
  padding: 28px clamp(20px, 5%, 64px) 72px;
  ${({ $column }) => $column && "margin-inline: auto; padding-inline: 0;"}
  ${({ $dim }) => $dim && "opacity: 0.3;"}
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
