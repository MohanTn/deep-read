import styled from "styled-components";

/** Bordered diagram box with the Expand button in its top right corner. */
export const Wrapper = styled.div`
  position: relative;
  margin: 1em 0;
  padding: 12px;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
`;

export const ExpandButton = styled.button.attrs({ type: "button" })`
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  padding: 2px 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.text};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 12px;
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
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
  overflow: hidden;
  background: ${({ theme }) => theme.colors.bg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
`;

export const Toolbar = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.raisedBg};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 12px;
`;

export const ZoomLevel = styled.output`
  min-width: 46px;
  text-align: center;
  color: ${({ theme }) => theme.colors.textDim};
  font-variant-numeric: tabular-nums;
`;

export const Hint = styled.span`
  margin-left: 6px;
  color: ${({ theme }) => theme.colors.textFaintest};
`;

export const Spacer = styled.div`
  flex: 1;
`;

export const ToolButton = styled.button`
  padding: 2px 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
`;

export const Stage = styled.div`
  flex: 1;
  position: relative;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.bg};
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
