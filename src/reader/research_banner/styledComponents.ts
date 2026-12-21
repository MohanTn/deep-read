import styled from "styled-components";

export const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.bannerBorder};
  background: ${({ theme }) => theme.colors.bannerBg};
  color: ${({ theme }) => theme.colors.bannerText};
  font-size: 13px;
  white-space: nowrap;
  b {
    font-weight: 600;
  }
  @media print {
    display: none;
  }
`;

export const Text = styled.span<{ $tone?: "bad" }>`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  ${({ theme, $tone }) => $tone === "bad" && `color: ${theme.colors.bad};`}
`;

export const Spacer = styled.span`
  flex: 1;
`;

/** Takes the page column's place while the corrections are reviewed. */
export const Review = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
`;

export const ReviewDoc = styled.div`
  padding: 28px clamp(20px, 5%, 64px) 72px;
`;

export const ReviewHeading = styled.h2`
  margin: 0 0 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.borderSoft};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  & + * {
    margin-bottom: 24px;
  }
`;
