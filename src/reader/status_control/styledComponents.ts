import styled from "styled-components";

export const Wrapper = styled.span`
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  font-size: 11px;
`;

export const Select = styled.select`
  padding: 1px 4px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 11px;
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
  }
`;

export const Changed = styled.span`
  color: ${({ theme }) => theme.colors.textFaint};
  white-space: nowrap;
`;

export const HistoryButton = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.link};
  font-size: 11px;
  cursor: pointer;
`;

export const HistoryList = styled.ul`
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 20;
  width: 260px;
  max-height: 300px;
  overflow-y: auto;
  margin: 0;
  padding: 6px 10px;
  list-style: none;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  background: ${({ theme }) => theme.colors.raisedBg};
  box-shadow: ${({ theme }) => theme.popShadow};
  li {
    padding: 3px 0;
  }
`;

export const HistoryMeta = styled.span`
  display: block;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Toast = styled.span`
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 30;
  padding: 6px 12px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  background: ${({ theme }) => theme.colors.raisedBg};
  box-shadow: ${({ theme }) => theme.popShadow};
  font-size: 12px;
  font-weight: 400;
`;

export const ErrorText = styled.span`
  color: ${({ theme }) => theme.colors.bad};
`;
