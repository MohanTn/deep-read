import styled from "styled-components";

export const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 12px clamp(20px, 5%, 64px) 0;
  padding: 10px 12px;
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
