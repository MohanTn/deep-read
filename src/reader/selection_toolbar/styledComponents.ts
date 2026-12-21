import styled from "styled-components";

// Position changes with every selection, so it goes through attrs instead of generating a class per value.
export const Toolbar = styled.div.attrs<{ $top: number; $left: number }>(({ $top, $left }) => ({
  style: { top: $top, left: $left },
}))`
  position: absolute;
  z-index: 20;
  transform: translate(-50%, 8px);
  display: flex;
  gap: ${({ theme }) => theme.space(1)};
  padding: ${({ theme }) => theme.space(1)};
  background: ${({ theme }) => theme.colors.text};
  border-radius: ${({ theme }) => theme.radius};
  box-shadow: ${({ theme }) => theme.shadow};
  @media print {
    display: none;
  }
`;

export const ToolButton = styled.button`
  font: inherit;
  font-size: 13px;
  padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(3)};
  border: none;
  border-radius: 6px;
  background: transparent;
  color: ${({ theme }) => theme.colors.accentText};
  cursor: pointer;
  &:hover {
    background: ${({ theme }) => theme.colors.accent};
  }
`;
