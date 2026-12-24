import type { CSSProperties } from "react";
import styled from "styled-components";
import { Button } from "../../components/app_shell/styledComponents";

/** Carries the chat's text size to every message without adding a box of its own. */
export const Scaled = styled.div.attrs<{ $scale: number }>(({ $scale }) => ({ style: { "--chat-scale": $scale } as CSSProperties }))<{
  $scale: number;
}>`
  display: contents;
`;

/** Wraps, so every button stays reachable in the narrowest chat column. */
export const ChatBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.raisedBg};
`;

export const Problem = styled.p`
  margin: 8px 12px 0;
  color: ${({ theme }) => theme.colors.bad};
  font-size: 12px;
`;

export const ZoomGroup =styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-left: auto;
`;

export const ZoomButton = styled(Button).attrs({ $size: "small" as const })`
  padding: 0 7px;
`;

export const Level = styled.button.attrs({ type: "button" })`
  min-width: 38px;
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textDim};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
`;
