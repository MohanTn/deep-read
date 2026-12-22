import styled, { css } from "styled-components";
import { PANEL_GAP, PANEL_WIDTH } from "../../lib/panelAnchor";
import type { PanelPlace } from "./types";

/**
 * Anchored, a rail beside the text as tall as the page, so the panel inside it can stick to either edge of the
 * window. Otherwise a strip that stays at the top of the window.
 */
export const Dock = styled.div<{ $mode: PanelPlace["mode"] }>`
  ${({ $mode }) =>
    $mode === "fallback"
      ? css`
          position: sticky;
          top: 0;
          z-index: 4;
        `
      : css`
          position: absolute;
          top: 0;
          bottom: 0;
          right: ${PANEL_GAP / 2}px;
          width: ${PANEL_WIDTH}px;
          z-index: 2;
        `}
  @media print {
    display: none;
  }
`;

/** Pushes the panel down level with its passage. The height goes through `style`, it changes with every anchor. */
export const Spacer = styled.div.attrs<{ $height: number }>(({ $height }) => ({ style: { height: $height } }))<{ $height: number }>``;

export const Panel = styled.section.attrs<{ $mode: PanelPlace["mode"]; $maxHeight: number }>(({ $maxHeight }) => ({
  style: $maxHeight ? { maxHeight: $maxHeight } : undefined,
}))<{ $mode: PanelPlace["mode"]; $maxHeight: number }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  padding: 10px 12px;
  ${({ $mode }) =>
    $mode === "fallback"
      ? css`
          margin: 0 clamp(20px, 5%, 64px);
          top: 0;
          max-height: 60vh;
        `
      : css`
          position: sticky;
          top: 8px;
          bottom: 8px;
        `}
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  font-size: 13px;
  @media print {
    display: none;
  }
`;

export const Heading = styled.h2`
  margin: 0;
  font-size: 13px;
  font-weight: 600;
`;

export const ScopeGroup = styled.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0;
  padding: 0;
  border: 0;
  legend {
    padding: 0;
    margin-bottom: 4px;
    color: ${({ theme }) => theme.colors.textFaint};
  }
  label {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  input {
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Instruction = styled.textarea`
  width: 100%;
  min-height: 56px;
  padding: 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.insetBg};
  font: inherit;
  resize: vertical;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

export const Diff = styled.div`
  display: grid;
  gap: 6px;
`;

/** The label carries the meaning, the tint only supports it, so the diff does not rely on color alone. */
export const DiffSide = styled.div<{ $side: "before" | "after" }>`
  padding: 6px 8px;
  border-left: 3px solid ${({ theme, $side }) => ($side === "before" ? theme.colors.bad : theme.colors.ok)};
  background: ${({ theme }) => theme.colors.insetBg};
  border-radius: ${({ theme }) => theme.radius};
  pre {
    margin: 4px 0 0;
    max-height: 220px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: ${({ theme }) => theme.fonts.mono};
    font-size: 12px;
  }
`;

export const SideLabel = styled.strong`
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Notes = styled.ul`
  margin: 0;
  padding-left: 18px;
  color: ${({ theme }) => theme.colors.warn};
`;

export const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.bad};
`;

export const Status = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textFaint};
`;
