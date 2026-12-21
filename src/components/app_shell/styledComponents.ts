import styled from "styled-components";

/** Columns change on every drag step, so they go through `style` instead of generating a class per width. */
export const Shell = styled.div.attrs<{ $columns: string }>(({ $columns }) => ({
  style: { gridTemplateColumns: $columns },
}))`
  display: grid;
  min-height: 100vh;
  @media (max-width: 900px) {
    display: block;
  }
  @media print {
    display: block;
  }
`;

export const Panel = styled.aside`
  position: sticky;
  top: 0;
  height: 100vh;
  min-width: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(6)};
  background: ${({ theme }) => theme.colors.background};
  font-size: 13px;
  /* Collapsed panels stay mounted (a running answer keeps streaming) but take no space and no focus. */
  &[inert] {
    visibility: hidden;
    overflow: hidden;
    padding: 0;
  }
  @media (max-width: 900px) {
    position: static;
    height: auto;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    &[inert] {
      display: none;
    }
  }
  @media print {
    display: none;
  }
`;

/** Docked assistant column (Ask, Simplify, Deep research). Its content fills it and scrolls inside. */
export const SidePanel = styled.aside`
  position: sticky;
  top: 0;
  height: 100vh;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.surface};
  /* Collapsed panels stay mounted (a running answer keeps streaming) but take no space and no focus. */
  &[inert] {
    visibility: hidden;
    overflow: hidden;
    padding: 0;
  }
  @media (max-width: 900px) {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 30;
    height: 70vh;
    border-top: 1px solid ${({ theme }) => theme.colors.border};
    box-shadow: ${({ theme }) => theme.shadow};
    &[inert] {
      display: none;
    }
  }
  @media print {
    display: none;
  }
`;

export const Main = styled.main`
  min-width: 0;
`;

export const BrandRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(2)};
`;

export const Brand = styled.a`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  font-size: 18px;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
`;

export const Logo = styled.span`
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.accent};
  color: ${({ theme }) => theme.colors.accentText};
`;

export const Pill = styled.span<{ $tone?: "accent" | "success" | "warning" | "danger" | "muted" }>`
  display: inline-flex;
  align-items: center;
  padding: 1px ${({ theme }) => theme.space(2)};
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  ${({ theme, $tone = "accent" }) => {
    const tones = {
      accent: [theme.colors.accentSoft, theme.colors.accent],
      success: [theme.colors.successSoft, theme.colors.success],
      warning: [theme.colors.warningSoft, theme.colors.warning],
      danger: [theme.colors.dangerSoft, theme.colors.danger],
      muted: [theme.colors.overlay, theme.colors.muted],
    } as const;
    const [bg, fg] = tones[$tone];
    return `background: ${bg}; color: ${fg};`;
  }}
`;

export const Spacer = styled.span`
  flex: 1;
`;

/** On/off switch. Checked (dark) slides the knob right. */
export const Switch = styled.button`
  position: relative;
  flex: none;
  width: 40px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.border};
  cursor: pointer;
  transition: background 0.15s;
  &::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.surface};
    box-shadow: ${({ theme }) => theme.cardShadow};
    transition: transform 0.15s;
  }
  &[aria-checked="true"] {
    background: ${({ theme }) => theme.colors.accent};
  }
  &[aria-checked="true"]::after {
    transform: translateX(18px);
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 2px;
  }
`;

/** Shared card for panel sections, also used by the reader's panel tools. */
export const PanelSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(3)};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusLarge};
  box-shadow: ${({ theme }) => theme.cardShadow};
`;

export const PanelHeading = styled.h2`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  margin: 0 0 ${({ theme }) => theme.space(1)};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  svg {
    color: ${({ theme }) => theme.colors.muted};
  }
`;

/** Panel buttons share one color: accent for the main action, a neutral outline for the rest. */
export const PanelButton = styled.button<{ $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(1.5)};
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  padding: ${({ theme }) => theme.space(1.5)} ${({ theme }) => theme.space(3)};
  border-radius: ${({ theme }) => theme.radius};
  border: 1px solid ${({ theme, $primary }) => ($primary ? theme.colors.accent : theme.colors.border)};
  background: ${({ theme, $primary }) => ($primary ? theme.colors.accent : theme.colors.surface)};
  color: ${({ theme, $primary }) => ($primary ? theme.colors.accentText : theme.colors.text)};
  cursor: pointer;
  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accent};
    color: ${({ theme, $primary }) => ($primary ? theme.colors.accentText : theme.colors.accent)};
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const PanelText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
  line-height: 1.45;
`;

export const InfoList = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: ${({ theme }) => theme.space(1.5)} ${({ theme }) => theme.space(3)};
  margin: 0;
  dt {
    color: ${({ theme }) => theme.colors.muted};
  }
  dd {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.space(1.5)};
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

export const AgentBadge = styled.span`
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  background: ${({ theme }) => theme.colors.accentSoft};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 9px;
  font-weight: 700;
`;

export const RecentList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;

export const RecentLink = styled.a`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(1.5)} ${({ theme }) => theme.space(2)};
  border-radius: ${({ theme }) => theme.radius};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  svg {
    color: ${({ theme }) => theme.colors.muted};
  }
  &:hover {
    background: ${({ theme }) => theme.colors.overlay};
  }
  &[aria-current="page"] {
    background: ${({ theme }) => theme.colors.accentSoft};
    color: ${({ theme }) => theme.colors.accent};
    font-weight: 600;
    svg {
      color: ${({ theme }) => theme.colors.accent};
    }
  }
`;

export const RecentTitle = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
