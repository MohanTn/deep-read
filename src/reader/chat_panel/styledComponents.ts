import type { CSSProperties } from "react";
import styled, { css } from "styled-components";
import { Button } from "../../components/app_shell/styledComponents";

/** Carries the chat's text size to every message without adding a box of its own. */
export const Scaled = styled.div.attrs<{ $scale: number }>(({ $scale }) => ({ style: { "--chat-scale": $scale } as CSSProperties }))<{
  $scale: number;
}>`
  display: contents;
`;

export const TabBar = styled.div`
  display: flex;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.raisedBg};
`;

/** Tabs like VS Code editor tabs: the active one has the panel color and an accent line on top. */
export const Tabs = styled.div`
  display: flex;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
`;

export const ZoomGroup = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
`;

export const ZoomButton = styled(Button).attrs({ $size: "small" as const })`
  padding: 0 7px;
`;

export const Level = styled.button.attrs({ type: "button" })`
  min-width: 38px;
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textDim};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
`;

export const Tab = styled.div<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 200px;
  border-right: 1px solid ${({ theme }) => theme.colors.borderSoft};
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 12px;
  white-space: nowrap;
  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
  ${({ $active, theme }) =>
    $active &&
    css`
      background: ${theme.colors.panelBg};
      color: ${theme.colors.text};
      font-weight: 600;
      box-shadow: inset 0 2px 0 ${theme.colors.accent};
    `}
`;

export const TabButton = styled.button.attrs({ type: "button" })`
  min-width: 0;
  padding: 6px 0 6px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  overflow: hidden;
  text-overflow: ellipsis;
  &:last-child {
    padding-right: 10px;
  }
`;

export const CloseTab = styled.button.attrs({ type: "button" })`
  flex: none;
  margin-right: 8px;
  padding: 0 2px;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textGhost};
  font-size: 13px;
  line-height: 1;
  &:hover {
    color: ${({ theme }) => theme.colors.textStrong};
  }
`;
