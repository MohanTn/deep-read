import styled from "styled-components";

export const Handle = styled.div`
  position: sticky;
  top: 0;
  z-index: 5;
  width: 10px;
  height: 100vh;
  @media (max-width: 900px) {
    display: none;
  }
  @media print {
    display: none;
  }
`;

/** The draggable strip. The visible border line is drawn in the middle and lights up on hover or focus. */
export const Grip = styled.div`
  position: absolute;
  inset: 0;
  cursor: col-resize;
  touch-action: none;
  &::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background: ${({ theme }) => theme.colors.border};
    transition: background 0.15s, width 0.15s;
  }
  &:hover::after,
  &:focus-visible::after,
  &[data-dragging="true"]::after {
    width: 3px;
    margin-left: -1px;
    background: ${({ theme }) => theme.colors.accent};
  }
  &:focus-visible {
    outline: none;
  }
`;

/** Centered on the border, but tucked inside the window edge once its panel is collapsed. */
export const ToggleButton = styled.button<{ $edge: "left" | "right" | null }>`
  position: absolute;
  top: ${({ theme }) => theme.space(14)};
  left: ${({ $edge }) => ($edge === "left" ? "2px" : $edge === "right" ? "auto" : "50%")};
  right: ${({ $edge }) => ($edge === "right" ? "2px" : "auto")};
  transform: ${({ $edge }) => ($edge ? "none" : "translateX(-50%)")};
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.muted};
  box-shadow: ${({ theme }) => theme.cardShadow};
  cursor: pointer;
  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.accent};
  }
`;
