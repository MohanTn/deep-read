import styled, { css } from "styled-components";

/** Tabs like VS Code editor tabs: the active one has the panel color and an accent line on top. */
export const Tabs = styled.div`
  display: flex;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.raisedBg};
  overflow-x: auto;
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
