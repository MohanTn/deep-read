import styled from "styled-components";
import type { RunLine, RunState } from "../../../lib/api";
import type { ColorName } from "../../../theme";

/** Popover under the run button, scrolling as a whole when it is taller than the window. */
export const Box = styled.div`
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 25;
  width: 460px;
  max-height: calc(100vh - 100px);
  overflow-y: auto;
  padding: 10px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
  font-size: 12px;
  white-space: normal;
`;

export const Top = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const Select = styled.select`
  flex: 1;
  min-width: 0;
  padding: 3px 4px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
`;

const STATE_COLORS: Record<RunState, ColorName> = {
  running: "link",
  finished: "ok",
  failed: "bad",
  stopped: "warn",
  interrupted: "warn",
};

export const State = styled.span<{ $state: RunState }>`
  color: ${({ theme, $state }) => theme.colors[STATE_COLORS[$state]]};
  font-weight: 600;
`;

export const Heading = styled.h3`
  margin: 10px 0 4px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
`;

export const Log = styled.ol`
  max-height: 200px;
  overflow-y: auto;
  margin: 0;
  padding: 6px 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.insetBg};
  list-style: none;
`;

export const LogLine = styled.li<{ $kind: RunLine["kind"] }>`
  padding: 2px 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  color: ${({ theme, $kind }) => ($kind === "tool" ? theme.colors.textFaint : theme.colors.text)};
  font-family: ${({ theme, $kind }) => ($kind === "tool" ? theme.fonts.mono : "inherit")};
  font-size: ${({ $kind }) => ($kind === "tool" ? "11px" : "12px")};
`;

export const Muted = styled.span`
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Result = styled.div`
  max-height: 240px;
  overflow: auto;
  padding: 0 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
  overflow-wrap: anywhere;
`;

export const FileList = styled.ul`
  max-height: 140px;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 11px;
  overflow-wrap: anywhere;
`;

export const Place = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 3px 10px;
  margin: 10px 0 0;
  dt {
    color: ${({ theme }) => theme.colors.textFaint};
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

export const Code = styled.code`
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 11px;
`;

export const CopyRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
`;

export const Reply = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 6px;
  margin-top: 10px;
`;

export const ReplyInput = styled.textarea`
  flex: 1;
  padding: 5px 6px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  resize: vertical;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const ErrorText = styled.p`
  margin: 6px 0 0;
  color: ${({ theme }) => theme.colors.bad};
  overflow-wrap: anywhere;
`;
