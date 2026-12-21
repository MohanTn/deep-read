import styled, { css } from "styled-components";

export const BlockWrapper = styled.div<{ $active?: boolean; $collapsible?: boolean }>`
  font-family: var(--reader-font, ${({ theme }) => theme.fonts.body});
  font-size: calc(18px * var(--reader-scale, 1));
  line-height: 1.65;
  border-radius: ${({ theme }) => theme.radius};
  transition: background 0.2s;
  scroll-margin-top: ${({ theme }) => theme.space(16)};
  ${({ $active, theme }) =>
    $active &&
    css`
      background: ${theme.colors.highlight};
      box-shadow: 0 0 0 ${theme.space(2)} ${theme.colors.highlight};
    `}
  ${({ $collapsible, theme }) =>
    $collapsible &&
    css`
      /* The toggle sits in the article's left padding, so heading text stays aligned with the body. */
      display: flex;
      align-items: baseline;
      gap: ${theme.space(2)};
      margin-left: calc(-1 * ${theme.space(7)});
      & > div {
        flex: 1;
        min-width: 0;
      }
    `}

  h1, h2, h3, h4 {
    font-family: ${({ theme }) => theme.fonts.ui};
    line-height: 1.25;
    margin: ${({ theme }) => theme.space(6)} 0 ${({ theme }) => theme.space(2)};
  }
  p, ul, ol, blockquote, table, pre { margin: ${({ theme }) => theme.space(3)} 0; }
  code {
    font-family: ${({ theme }) => theme.fonts.mono};
    font-size: 0.85em;
    background: ${({ theme }) => theme.colors.codeBackground};
    padding: 1px 4px;
    border-radius: 4px;
  }
  pre {
    background: ${({ theme }) => theme.colors.codeBackground};
    padding: ${({ theme }) => theme.space(3)};
    border-radius: ${({ theme }) => theme.radius};
    overflow-x: auto;
    code { background: none; padding: 0; }
  }
  blockquote {
    border-left: 4px solid ${({ theme }) => theme.colors.accent};
    background: ${({ theme }) => theme.colors.accentSoft};
    margin-left: 0;
    padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(4)};
    border-radius: 0 ${({ theme }) => theme.radius} ${({ theme }) => theme.radius} 0;
  }
  table { border-collapse: collapse; }
  th, td {
    border: 1px solid ${({ theme }) => theme.colors.border};
    padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(3)};
  }
  img { max-width: 100%; }
  a { color: ${({ theme }) => theme.colors.accent}; }
`;

export const SectionToggle = styled.button`
  flex: none;
  width: ${({ theme }) => theme.space(5)};
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 14px;
  cursor: pointer;
  user-select: none;
  &:hover {
    color: ${({ theme }) => theme.colors.accent};
  }
  @media print {
    visibility: hidden;
  }
`;
