import styled from "styled-components";
import { PanelButton } from "../../components/app_shell/styledComponents";

export const IconButton = styled(PanelButton)`
  width: 26px;
  height: 26px;
  padding: 0;
  font-size: 16px;
  line-height: 1;
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1.5)};
  margin-bottom: ${({ theme }) => theme.space(1)};
  h2 {
    flex: 1;
    margin: 0;
  }
`;

export const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;

export const Item = styled.li<{ $depth: number }>`
  display: flex;
  align-items: center;
  padding-left: ${({ theme, $depth }) => theme.space(($depth - 1) * 3)};
`;

export const Toggle = styled.button`
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.muted};
  cursor: pointer;
  font-size: 11px;
`;

export const ToggleSpacer = styled.span`
  flex: none;
  width: 20px;
`;

export const Jump = styled.button<{ $active: boolean; $depth: number }>`
  flex: 1;
  min-width: 0;
  text-align: left;
  font: inherit;
  font-size: 13px;
  font-weight: ${({ $depth }) => ($depth <= 2 ? 600 : 400)};
  padding: 2px ${({ theme }) => theme.space(2)};
  border: none;
  border-left: 2px solid ${({ theme, $active }) => ($active ? theme.colors.accent : "transparent")};
  border-radius: 0 ${({ theme }) => theme.radius} ${({ theme }) => theme.radius} 0;
  background: ${({ theme, $active }) => ($active ? theme.colors.accentSoft : "none")};
  color: ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.text)};
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:hover {
    background: ${({ theme }) => theme.colors.overlay};
  }
`;
