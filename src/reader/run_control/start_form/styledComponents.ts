import styled, { css } from "styled-components";

/** Popover under the Implement button, like the Save as box. */
export const Box = styled.form`
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 25;
  width: 340px;
  padding: 10px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  white-space: normal;
`;

export const Title = styled.div`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 600;
`;

export const Field = styled.label`
  display: block;
  margin-top: 8px;
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 11px;
`;

const input = css`
  display: block;
  width: 100%;
  margin-top: 3px;
  padding: 5px 6px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Select = styled.select`
  ${input}
`;

export const PathInput = styled.input`
  ${input}
  font-family: ${({ theme }) => theme.fonts.mono};
`;

export const CommandsInput = styled.textarea`
  ${input}
  font-family: ${({ theme }) => theme.fonts.mono};
  resize: vertical;
`;

export const Hint = styled.p`
  margin: 6px 0 0;
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 11px;
`;

export const ErrorText = styled.p`
  margin: 6px 0 0;
  color: ${({ theme }) => theme.colors.bad};
  font-size: 12px;
  overflow-wrap: anywhere;
`;

export const Actions = styled.div`
  display: flex;
  gap: 6px;
  margin-top: 10px;
  & > button {
    flex: 1;
  }
`;
