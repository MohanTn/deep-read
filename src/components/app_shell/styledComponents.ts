import styled, { css } from "styled-components";

/**
 * Full-width header row, then sidebar | handle | page | handle | chat below it.
 * Columns change on every drag step, so they go through `style` instead of generating a class per width.
 */
export const Shell = styled.div.attrs<{ $columns: string }>(({ $columns }) => ({
  style: { gridTemplateColumns: $columns },
}))`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100vh;
  & > * {
    grid-row: 2;
    min-height: 0;
  }
  & > header {
    grid-row: 1;
    grid-column: 1 / -1;
  }
  @media print {
    display: block;
    height: auto;
    & > :not(main) {
      display: none;
    }
  }
`;

export const Header = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: 6px 12px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.raisedBg};
  white-space: nowrap;
  /* Below this width the controls no longer fit in one row. Right aligned, so the popovers under them stay on screen. */
  @media (max-width: 1640px) {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
`;

/** As wide as the sidebar, so the document title lines up with the page column. Set through `style` per drag step. */
export const HeaderLeft = styled.div.attrs<{ $width: number }>(({ $width }) => ({
  style: { minWidth: $width > 0 ? `${$width}px` : undefined },
}))`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
`;

export const Brand = styled.a`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
`;

export const Logo = styled.span`
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.accent};
  color: ${({ theme }) => theme.colors.accentText};
  font-size: 11px;
`;

export const HeaderTitle = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 600;
`;

export const Spacer = styled.span`
  flex: 1;
`;

export const Sep = styled.span`
  width: 1px;
  align-self: stretch;
  margin: 2px;
  background: ${({ theme }) => theme.colors.borderSoft};
`;

type ButtonProps = { $size?: "default" | "small" | "glyph"; $active?: boolean; $primary?: boolean };

/** The one button style of the app, `.btn` in the design: flat, 1px border, 3px corners. */
export const Button = styled.button.attrs<ButtonProps>(({ type }) => ({ type: type ?? "button" }))<ButtonProps>`
  padding: 3px 10px;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;
  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
  &:disabled {
    color: ${({ theme }) => theme.colors.textGhost};
    border-color: ${({ theme }) => theme.colors.borderSoft};
    cursor: default;
  }
  ${({ $size, theme }) =>
    $size === "small" &&
    css`
      padding: 2px 8px;
      border-color: ${theme.colors.borderInput};
      font-size: 12px;
    `}
  ${({ $size, theme }) =>
    $size === "glyph" &&
    css`
      padding: 2px 9px;
      border-color: ${theme.colors.borderInput};
      line-height: 1.2;
    `}
  ${({ $active, theme }) =>
    $active &&
    css`
      background: ${theme.colors.selectedBg};
      border-color: ${theme.colors.selectedBorder};
    `}
  ${({ $primary, theme }) =>
    $primary &&
    css`
      background: ${theme.colors.accent};
      border-color: ${theme.colors.accent};
      color: ${theme.colors.accentText};
      &:hover:not(:disabled) {
        background: ${theme.colors.accent};
        filter: brightness(0.96);
      }
      &:disabled {
        color: ${theme.colors.accentText};
        border-color: ${theme.colors.accent};
        opacity: 0.5;
      }
    `}
`;

export const Chip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  color: ${({ theme }) => theme.colors.textDim};
  font-size: 12px;
`;

export const Dot = styled.span<{ $tone?: "accent" | "link" }>`
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ theme, $tone }) => ($tone === "link" ? theme.colors.link : theme.colors.accent)};
`;

export const Status = styled.span`
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 12px;
`;

export const Sidebar = styled.aside`
  grid-column: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.panelBg};
`;

/** Stacked sidebar section, like the explorer views in VS Code. `$grow` takes the remaining height. */
export const SideSection = styled.section<{ $grow?: boolean }>`
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  &:first-of-type {
    border-top: 0;
  }
  ${({ $grow }) => $grow && "flex: 1;"}
`;

export const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 12px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.borderSoft};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font: inherit;
`;

export const Count = styled.span`
  color: ${({ theme }) => theme.colors.textGhost};
  font-size: 10px;
  font-weight: 500;
`;

export const LinkButton = styled.button.attrs({ type: "button" })`
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textGhost};
  font-size: 10px;
  &:hover:not(:disabled) {
    color: ${({ theme }) => theme.colors.accent};
  }
  &:disabled {
    cursor: default;
    opacity: 0.6;
  }
`;

export const SectionBody = styled.div`
  overflow-y: auto;
  padding: 6px;
`;

export const ItemList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Item = styled.a<{ $selected?: boolean }>`
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 5px 8px;
  border-radius: ${({ theme }) => theme.radius};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;
  text-decoration: none;
  white-space: nowrap;
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
  ${({ $selected, theme }) =>
    $selected &&
    css`
      background: ${theme.colors.selectedBg};
      font-weight: 600;
      &:hover {
        background: ${theme.colors.selectedBg};
      }
    `}
`;

export const ItemName = styled.span`
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const ItemMeta = styled.span<{ $selected?: boolean }>`
  flex: none;
  margin-left: auto;
  color: ${({ theme, $selected }) => ($selected ? theme.colors.selectedText : theme.colors.textFaintest)};
  font-size: 11px;
  font-weight: 400;
`;

export const EmptyText = styled.p`
  margin: 8px;
  color: ${({ theme }) => theme.colors.textFainter};
  font-size: 12px;
`;

export const InfoList = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 3px 10px;
  margin: 0;
  padding: 4px 8px;
  font-size: 12px;
  dt {
    color: ${({ theme }) => theme.colors.textFaint};
  }
  dd {
    margin: 0;
    text-align: right;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export const Handle = styled.div<{ $column: 2 | 4 }>`
  grid-column: ${({ $column }) => $column};
`;

export const Main = styled.main`
  grid-column: 3;
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: ${({ theme }) => theme.colors.bg};
`;

export const ChatColumn = styled.aside`
  grid-column: 5;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.panelBg};
  &[hidden] {
    display: none;
  }
`;

export const ChatHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 600;
`;
