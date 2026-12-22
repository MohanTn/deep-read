import styled from "styled-components";
import type { Status } from "../../lib/api";
import type { ColorName } from "../../theme";

export const STATUS_COLORS: Record<Status, ColorName> = { draft: "textGhost", "in-review": "warn", approved: "ok", done: "link" };

/** The label keeps the normal text color for contrast, the dot adds the color. */
export const Badge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 11px;
  white-space: nowrap;
`;

export const BadgeDot = styled.span<{ $status: Status }>`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${({ theme, $status }) => theme.colors[STATUS_COLORS[$status]]};
`;
