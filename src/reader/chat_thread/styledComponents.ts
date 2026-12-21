import styled from "styled-components";
import { Button } from "../../components/app_shell/styledComponents";

export const View = styled.section`
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  &[hidden] {
    display: none;
  }
`;

export const Scope = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px 0;
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 11px;
  b {
    color: ${({ theme }) => theme.colors.textMuted};
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export const ScopeDot = styled.span<{ $document?: boolean }>`
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${({ theme, $document }) => ($document ? theme.colors.link : theme.colors.accent)};
`;

/** Two lines of the selected text. The clamp sits on the inner text, padding would let a third line peek through. */
export const QuoteText = styled.span`
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

export const Quote = styled.blockquote`
  margin: 4px 12px 8px;
  padding: 4px 8px;
  border-left: 2px solid ${({ theme }) => theme.colors.selectedBorder};
  border-radius: 0 ${({ theme }) => theme.radius} ${({ theme }) => theme.radius} 0;
  background: ${({ theme }) => theme.colors.raisedBg};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
`;

export const Thread = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 12px;
`;

/** One question and its answer. Answers render through the document renderer, scaled to 12px. */
export const Turn = styled.div`
  --reader-scale: 0.8;
  --reader-font: ${({ theme }) => theme.fonts.ui};
  margin-bottom: 8px;
  padding: 6px 8px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
  font-size: 12px;
  line-height: 1.5;
  p {
    margin: 4px 0;
  }
`;

export const Question = styled.div`
  margin-bottom: 4px;
  font-weight: 600;
  white-space: pre-wrap;
`;

export const Muted = styled.p`
  margin: 4px 0;
  color: ${({ theme }) => theme.colors.textFainter};
  font-size: 12px;
`;

export const Hint = styled.p`
  margin: 8px 0;
  color: ${({ theme }) => theme.colors.textFainter};
  font-size: 12px;
`;

export const Suggestions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
`;

export const Suggestion = styled(Button).attrs({ $size: "small" as const })`
  padding: 2px 8px;
  font-size: 11px;
`;

export const ErrorText = styled.p`
  margin: 4px 0 8px;
  color: ${({ theme }) => theme.colors.bad};
  font-size: 12px;
  white-space: pre-wrap;
`;

export const PreviewHeading = styled.div`
  margin-bottom: 4px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
`;

export const PreviewActions = styled.div`
  display: flex;
  gap: 6px;
  margin-top: 6px;
  & > button {
    flex: 1;
  }
`;

export const InputBox = styled.div`
  margin: 4px 12px;
`;

export const Input = styled.textarea`
  width: 100%;
  padding: 5px 6px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.bg};
  font-size: 12px;
  resize: vertical;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Actions = styled.div`
  display: flex;
  gap: 6px;
  padding: 6px 12px 12px;
  & > button {
    flex: 1;
    padding: 4px 0;
    font-size: 12px;
  }
`;
