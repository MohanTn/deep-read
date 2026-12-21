import styled from "styled-components";

export const Wrapper = styled.div`
  position: relative;
  &:hover > button,
  & > button:focus-visible {
    opacity: 1;
  }
`;

export const ExpandButton = styled.button`
  position: absolute;
  top: ${({ theme }) => theme.space(2)};
  right: ${({ theme }) => theme.space(2)};
  z-index: 1;
  opacity: 0;
  transition: opacity 0.15s;
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 13px;
  padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(2)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  @media (hover: none) {
    opacity: 1;
  }
  @media print {
    display: none;
  }
`;

export const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  padding: ${({ theme }) => theme.space(6)};
  background: ${({ theme }) => theme.colors.scrim};
`;

export const Dialog = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radius};
  box-shadow: ${({ theme }) => theme.shadow};
  overflow: hidden;
`;

export const Toolbar = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(3)};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 14px;
`;

export const ZoomLevel = styled.output`
  min-width: 48px;
  text-align: center;
  color: ${({ theme }) => theme.colors.muted};
`;

export const Hint = styled.span`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
`;

export const Spacer = styled.div`
  flex: 1;
`;

export const ToolButton = styled.button`
  font: inherit;
  min-width: 32px;
  padding: ${({ theme }) => theme.space(1)} ${({ theme }) => theme.space(2)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
`;

export const Stage = styled.div`
  flex: 1;
  position: relative;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.background};
  touch-action: none;
`;

export const PanStage = styled(Stage)`
  cursor: grab;
  &:active {
    cursor: grabbing;
  }
`;

/** Transform changes on every zoom and drag step, so it goes through `style` instead of generating a class per value. */
export const Canvas = styled.div.attrs<{ $scale: number; $x: number; $y: number }>(({ $scale, $x, $y }) => ({
  style: { transform: `translate(${$x}px, ${$y}px) scale(${$scale})` },
}))`
  position: absolute;
  inset: ${({ theme }) => theme.space(4)};
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
`;

export const Fill = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
`;
