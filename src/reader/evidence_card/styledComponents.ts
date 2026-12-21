import styled from "styled-components";

// Position follows the hovered citation or clicked claim, so it goes through attrs instead of a class per value.
export const Card = styled.div.attrs<{ $top: number; $left: number }>(({ $top, $left }) => ({
  style: { top: $top, left: $left },
}))`
  position: absolute;
  z-index: 30;
  width: 280px;
  max-width: calc(100% - 24px);
  padding: 8px 10px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 12px;
  line-height: 1.45;
  @media print {
    display: none;
  }
`;

export const TopRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

/** Verdict label with a dot in the verdict's color, like the claim underline in the page. */
export const Verdict = styled.span<{ $verdict: "supported" | "contradicted" | "unresolved" }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: ${({ theme, $verdict }) => ({ supported: theme.colors.ok, contradicted: theme.colors.bad, unresolved: theme.colors.warn })[$verdict]};
  &::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
  }
`;

export const CiteNumber = styled.span`
  font-weight: 600;
  color: ${({ theme }) => theme.colors.link};
`;

export const Spacer = styled.span`
  flex: 1;
`;

export const CloseButton = styled.button`
  padding: 0 4px;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 14px;
  line-height: 1;
  &:hover {
    color: ${({ theme }) => theme.colors.textStrong};
  }
`;

export const Quote = styled.q`
  display: block;
  margin: 6px 0;
  padding-left: 8px;
  border-left: 2px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const Note = styled.p`
  margin: 6px 0 0;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Source = styled.div`
  margin-top: 6px;
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 11px;
  overflow-wrap: anywhere;
`;

export const SourceTitle = styled.a`
  color: ${({ theme }) => theme.colors.link};
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
`;
