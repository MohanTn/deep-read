import styled from "styled-components";
import type { ReaderFont } from "../text_settings/useTextSettings";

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
  font-weight: 500;
  padding: ${({ theme }) => theme.space(1.5)} ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.accent};
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

/** Sets the reader zoom and font as CSS variables, so only the text column changes. */
export const Article = styled.article<{ $scale: number; $font: ReaderFont }>`
  --reader-scale: ${({ $scale }) => $scale};
  --reader-font: ${({ theme, $font }) => theme.fonts[$font]};
  max-width: 760px;
  margin: ${({ theme }) => theme.space(6)} auto ${({ theme }) => theme.space(24)};
  padding: ${({ theme }) => theme.space(10)} ${({ theme }) => theme.space(12)};
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radiusLarge};
  border: 1px solid ${({ theme }) => theme.colors.border};
  box-shadow: ${({ theme }) => theme.cardShadow};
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
  font-size: calc(14px * var(--reader-scale, 1));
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

export const VerdictRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space(1.5)};
`;

export const CheckLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  input {
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;
