import styled from "styled-components";

// Position follows the hovered citation or clicked claim, so it goes through attrs instead of a class per value.
export const Card = styled.div.attrs<{ $top: number; $left: number }>(({ $top, $left }) => ({
  style: { top: $top, left: $left },
}))`
  position: absolute;
  z-index: 25;
  width: 340px;
  max-width: calc(100vw - 24px);
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(3)};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusLarge};
  box-shadow: ${({ theme }) => theme.shadow};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 13px;
  line-height: 1.45;
  @media print {
    display: none;
  }
`;

export const TopRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
`;

export const Verdict = styled.span<{ $verdict: "supported" | "contradicted" | "unresolved" }>`
  padding: 1px ${({ theme }) => theme.space(2)};
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  ${({ theme, $verdict }) => {
    const tones = {
      supported: [theme.colors.successSoft, theme.colors.success],
      contradicted: [theme.colors.dangerSoft, theme.colors.danger],
      unresolved: [theme.colors.warningSoft, theme.colors.warning],
    } as const;
    const [bg, fg] = tones[$verdict];
    return `background: ${bg}; color: ${fg};`;
  }}
`;

export const CiteNumber = styled.span`
  font-weight: 700;
  color: ${({ theme }) => theme.colors.accent};
`;

export const Spacer = styled.span`
  flex: 1;
`;

export const CloseButton = styled.button`
  padding: 0 ${({ theme }) => theme.space(1)};
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
`;

export const SourceTitle = styled.a`
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  overflow-wrap: anywhere;
  &:hover {
    color: ${({ theme }) => theme.colors.accent};
    text-decoration: underline;
  }
`;

export const Site = styled.span`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 12px;
  overflow-wrap: anywhere;
`;

export const Quote = styled.blockquote`
  margin: 0;
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(3)};
  border-left: 3px solid ${({ theme }) => theme.colors.accent};
  background: ${({ theme }) => theme.colors.accentSoft};
  border-radius: 0 ${({ theme }) => theme.radius} ${({ theme }) => theme.radius} 0;
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: 14px;
`;

export const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.muted};
`;
