import styled from "styled-components";

export const Figure = styled.figure`
  margin: 0;
  overflow: visible;
  text-align: center;
  svg {
    display: block;
    max-width: 100%;
    height: auto;
    margin: 0 auto;
  }
  .nodeLabel,
  .edgeLabel {
    overflow-wrap: anywhere;
    word-break: break-word;
  }
`;

/** Popup copy of the SVG. Mermaid sets an inline max-width, so `!important` is needed to let it fill the stage. */
export const FullSvg = styled.div`
  width: 100%;
  height: 100%;
  svg {
    width: 100%;
    height: 100%;
    max-width: none !important;
  }
`;

export const ErrorText = styled.p`
  margin: 0 0 8px;
  padding: 12px;
  color: ${({ theme }) => theme.colors.bad};
  background: ${({ theme }) => theme.colors.insetBg};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 12px;
  white-space: pre-wrap;
  text-align: left;
`;

export const Source = styled.pre`
  margin: 0;
  padding: 12px;
  overflow-x: auto;
  text-align: left;
  background: ${({ theme }) => theme.colors.insetBg};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 13px;
`;
