import styled from "styled-components";
import { Button } from "../../components/app_shell/styledComponents";

// Position changes with every selection, so it goes through attrs instead of generating a class per value.
// `top` is the selection's first line, the toolbar sits just above it.
export const Toolbar = styled.div.attrs<{ $top: number; $left: number }>(({ $top, $left }) => ({
  style: { top: $top, left: $left },
}))`
  position: absolute;
  z-index: 30;
  transform: translateY(calc(-100% - 6px));
  display: flex;
  gap: 4px;
  padding: 4px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  @media print {
    display: none;
  }
`;

export const ToolButton = styled(Button).attrs({ $size: "small" as const })``;
