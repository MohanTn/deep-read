import { createGlobalStyle } from "styled-components";
import { paletteCss } from "./theme";

export const GlobalStyle = createGlobalStyle`
  :root {
    ${paletteCss("dark")}
    color-scheme: dark;
    font-synthesis: none;
  }
  :root[data-theme="light"] {
    ${paletteCss("light")}
    color-scheme: light;
  }
  :root[data-theme="dark"] ::-webkit-scrollbar { width: 10px; height: 10px; }
  :root[data-theme="dark"] ::-webkit-scrollbar-thumb { background: #4a4a4a; border-radius: 5px; }
  :root[data-theme="dark"] ::-webkit-scrollbar-track { background: #2a2a2a; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    overflow: hidden;
    background: ${({ theme }) => theme.colors.bg};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.ui};
  }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; }
  ::selection { background: ${({ theme }) => theme.colors.selectedBg}; }
  /* Deep research verdicts, painted with the CSS Custom Highlight API so the document markup is untouched. */
  ::highlight(dr-selection) { background-color: ${({ theme }) => theme.colors.selectedBg}; }
  ::highlight(dr-supported) { text-decoration: underline 2px dotted ${({ theme }) => theme.colors.ok}; text-underline-offset: 3px; }
  ::highlight(dr-contradicted) { text-decoration: underline 2px dotted ${({ theme }) => theme.colors.bad}; text-underline-offset: 3px; }
  ::highlight(dr-unresolved) { text-decoration: underline 2px dotted ${({ theme }) => theme.colors.warn}; text-underline-offset: 3px; }
  @media print {
    :root, :root[data-theme] {
      ${paletteCss("light")}
      color-scheme: light;
    }
    html, body { height: auto; overflow: visible; }
  }
`;
