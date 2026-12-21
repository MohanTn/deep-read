import styled from "styled-components";

/** The 4px border between a side panel and the page. It turns accent on hover, focus or while dragging. */
export const Grip = styled.div`
  height: 100%;
  cursor: col-resize;
  touch-action: none;
  background: ${({ theme }) => theme.colors.borderSoft};
  transition: background 0.15s;
  &:hover,
  &:focus-visible,
  &[data-dragging="true"] {
    outline: none;
    background: ${({ theme }) => theme.colors.accent};
  }
  @media print {
    display: none;
  }
`;
