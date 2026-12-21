import styled from "styled-components";

export const Page = styled.div`
  min-height: 100vh;
`;

export const TopBar = styled.header`
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(4)};
  background: ${({ theme }) => theme.colors.surface};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  @media print {
    display: none;
  }
`;

export const Title = styled.h1`
  flex: 1;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Status = styled.span`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
`;

export const BarButton = styled.button`
  font: inherit;
  font-size: 14px;
  padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const Article = styled.article`
  max-width: 760px;
  margin: ${({ theme }) => theme.space(8)} auto ${({ theme }) => theme.space(24)};
  padding: ${({ theme }) => theme.space(8)} ${({ theme }) => theme.space(12)};
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radius};
  border: 1px solid ${({ theme }) => theme.colors.border};
  @media print {
    border: none;
    margin: 0;
    padding: 0;
    max-width: none;
  }
`;

export const Hint = styled.p`
  max-width: 760px;
  margin: ${({ theme }) => theme.space(4)} auto 0;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
  @media print {
    display: none;
  }
`;

export const SourceEditor = styled.textarea`
  width: 100%;
  min-height: 70vh;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 14px;
  line-height: 1.5;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  padding: ${({ theme }) => theme.space(3)};
`;

export const Message = styled.p`
  text-align: center;
  margin-top: ${({ theme }) => theme.space(16)};
  color: ${({ theme }) => theme.colors.muted};
`;
