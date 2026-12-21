import styled from "styled-components";

/** Popover under the Export button, styled like the comment editor in the design. */
export const Box = styled.form`
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 25;
  width: 280px;
  padding: 8px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  white-space: normal;
`;

export const Title = styled.div`
  margin-bottom: 4px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
`;

export const PathInput = styled.input`
  width: 100%;
  padding: 5px 6px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.bg};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 12px;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Actions = styled.div`
  display: flex;
  gap: 6px;
  margin-top: 6px;
  & > button {
    flex: 1;
  }
`;

export const Message = styled.p<{ $tone?: "bad" }>`
  margin: 6px 0 0;
  color: ${({ theme, $tone }) => ($tone === "bad" ? theme.colors.bad : theme.colors.textFaint)};
  font-size: 12px;
  overflow-wrap: anywhere;
`;

export const PathText = styled.code`
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 11px;
`;
