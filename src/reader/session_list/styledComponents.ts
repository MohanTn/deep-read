import styled, { css } from "styled-components";
import { Dot, ItemList } from "../../components/app_shell/styledComponents";

export const List = styled(ItemList)`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
  &:focus {
    outline: none;
  }
`;

export const Entry = styled.li`
  display: flex;
  align-items: center;
  gap: 4px;
  & > :last-child {
    flex: none;
  }
`;

/** Dot and title on the first line, the details under the title. */
export const Row = styled.button.attrs({ type: "button" })<{ $active: boolean }>`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 8px;
  align-items: center;
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: ${({ theme }) => theme.radius};
  background: none;
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  text-align: left;
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -2px;
  }
  ${({ $active, theme }) =>
    $active &&
    css`
      &,
      &:hover {
        background: ${theme.colors.selectedBg};
      }
    `}
`;

/** Keeps its space on the other rows, so all titles line up. */
export const ActiveDot = styled(Dot)<{ $active: boolean }>`
  visibility: ${({ $active }) => ($active ? "visible" : "hidden")};
`;

export const Title = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
`;

export const Meta = styled.span`
  grid-column: 2;
  color: ${({ theme }) => theme.colors.textDim};
  font-size: 11px;
`;
