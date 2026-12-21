import styled, { css } from "styled-components";

export const List = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** Indent is set through `style` from the heading depth. */
export const Item = styled.li.attrs<{ $depth: number }>(({ $depth }) => ({
  style: { paddingLeft: `${8 + ($depth - 1) * 14}px` },
}))`
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-right: 8px;
  border-radius: ${({ theme }) => theme.radius};
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
`;

export const Toggle = styled.button.attrs({ type: "button" })`
  flex: none;
  width: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textGhost};
  font-size: 9px;
  &:hover {
    color: ${({ theme }) => theme.colors.accent};
  }
`;

export const ToggleSpacer = styled.span`
  flex: none;
  width: 8px;
`;

export const Jump = styled.button.attrs({ type: "button" })<{ $active: boolean }>`
  flex: 1;
  min-width: 0;
  padding: 3px 0;
  border: 0;
  background: none;
  font-size: 12px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  ${({ $active, theme }) =>
    $active &&
    css`
      color: ${theme.colors.accent};
      font-weight: 600;
    `}
`;
