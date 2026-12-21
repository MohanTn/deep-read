import { createGlobalStyle } from "styled-components";
import { paletteCss } from "./theme";

export const GlobalStyle = createGlobalStyle`
  :root {
    ${paletteCss("dark")}
    color-scheme: dark;
  }
  :root[data-theme="light"] {
    ${paletteCss("light")}
    color-scheme: light;
  }
  * { box-sizing: border-box; }
  /* Deep research verdicts, painted with the CSS Custom Highlight API so the document markup is untouched. */
  ::highlight(dr-supported) {
    background-color: ${({ theme }) => theme.colors.successSoft};
    text-decoration: underline 2px ${({ theme }) => theme.colors.success};
  }
  ::highlight(dr-contradicted) {
    background-color: ${({ theme }) => theme.colors.dangerSoft};
    text-decoration: underline 2px ${({ theme }) => theme.colors.danger};
  }
  ::highlight(dr-unresolved) {
    background-color: ${({ theme }) => theme.colors.warningSoft};
    text-decoration: underline 2px dotted ${({ theme }) => theme.colors.warning};
  }
  body {
    margin: 0;
    background: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.ui};
  }
  @media print {
    :root, :root[data-theme] {
      ${paletteCss("light")}
      color-scheme: light;
    }
    body { background: ${({ theme }) => theme.colors.surface}; }
  }
`;
