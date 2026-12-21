import styled from "styled-components";
import { Button } from "../../components/app_shell/styledComponents";

export const Wrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

export const ZoomButton = styled(Button).attrs({ $size: "small" as const })``;

/** Reads as plain text like the zoom level in the design, but resets the size when clicked. */
export const Level = styled.button`
  min-width: 42px;
  padding: 0;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textDim};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
`;

export const FontSelect = styled.select`
  padding: 2px 6px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  font-size: 12px;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;
