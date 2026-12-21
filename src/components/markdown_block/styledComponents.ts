import styled, { css } from "styled-components";

type WrapperProps = { $fold?: boolean; $depth?: number };

/** Heading font size relative to the body text, matching the h1 to h3 sizes below. */
const headingScale = (depth: number) => ({ 1: 1.8, 2: 1.4, 3: 1.1 })[depth] ?? 1;

/** One top-level block of the document, styled like the VS Code markdown preview. */
export const BlockWrapper = styled.div<WrapperProps>`
  font-family: var(--reader-font, ${({ theme }) => theme.fonts.ui});
  font-size: calc(15px * var(--reader-scale, 1));
  line-height: 1.6;
  border-radius: 2px;
  scroll-margin-top: ${({ theme }) => theme.space(4)};

  h1, h2, h3, h4 {
    margin: 1.2em 0 0.5em;
    line-height: 1.25;
  }
  h1 {
    margin-top: 0;
    font-size: 1.8em;
    padding-bottom: 0.3em;
    border-bottom: 1px solid ${({ theme }) => theme.colors.borderSoft};
  }
  h2 {
    font-size: 1.4em;
    padding-bottom: 0.25em;
    border-bottom: 1px solid ${({ theme }) => theme.colors.borderSoft};
  }
  h3 {
    font-size: 1.1em;
  }
  p {
    margin: 0.6em 0;
  }
  a {
    color: ${({ theme }) => theme.colors.link};
  }
  blockquote {
    margin: 1em 0;
    padding: 2px 14px;
    border-left: 3px solid ${({ theme }) => theme.colors.border};
    color: ${({ theme }) => theme.colors.textMuted};
  }
  ul, ol {
    padding-left: 26px;
  }
  hr {
    margin: 1.5em 0;
    border: 0;
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
  table {
    display: block;
    max-width: 100%;
    overflow-x: auto;
    margin: 1em 0;
    border-collapse: collapse;
    font-size: 0.93em;
  }
  th, td {
    padding: 5px 10px;
    border: 1px solid ${({ theme }) => theme.colors.border};
    text-align: left;
  }
  th {
    background: ${({ theme }) => theme.colors.insetBg};
    font-weight: 600;
  }
  code {
    font-family: ${({ theme }) => theme.fonts.mono};
    font-size: 0.9em;
    background: ${({ theme }) => theme.colors.insetBg2};
    padding: 1px 4px;
    border-radius: ${({ theme }) => theme.radius};
  }
  pre {
    margin: 1em 0;
    padding: 12px;
    overflow-x: auto;
    background: ${({ theme }) => theme.colors.insetBg};
    border: 1px solid ${({ theme }) => theme.colors.borderSoft};
    border-radius: ${({ theme }) => theme.radius};
    font-size: 0.87em;
    line-height: 1.5;
    code {
      padding: 0;
      background: none;
      font-size: 1em;
    }
  }
  img {
    max-width: 100%;
    height: auto;
  }

  /*
   * A heading that owns a section shows its fold arrow inside the heading line, and the h1/h2 rule spans both.
   * The heading's margins move to this wrapper, scaled by the heading size, so they collapse with the
   * neighbouring blocks' margins exactly as a plain heading's would.
   */
  ${({ $fold, $depth = 0, theme }) =>
    $fold &&
    css`
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin: ${1.2 * headingScale($depth)}em 0 ${0.5 * headingScale($depth)}em;
      & > div {
        flex: 1;
        min-width: 0;
      }
      & > div > :is(h1, h2, h3, h4, h5, h6) {
        margin: 0;
      }
      ${$depth <= 2 &&
      css`
        border-bottom: 1px solid ${theme.colors.borderSoft};
        & > div > :is(h1, h2) {
          border-bottom: 0;
        }
      `}
    `}
`;

export const SectionToggle = styled.button`
  flex: none;
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.textGhost};
  font-size: 11px;
  user-select: none;
  &:hover {
    color: ${({ theme }) => theme.colors.accent};
  }
  @media print {
    visibility: hidden;
  }
`;
