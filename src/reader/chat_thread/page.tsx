import { useEffect, type Ref } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import type { ChatScope } from "../../lib/api";
import type { Turn as ChatTurn } from "../../lib/blocks";
import {
  Actions, ErrorText, Hint, Input, InputBox, Muted, PreviewActions, PreviewHeading, Question, Quote, QuoteText, Scope, ScopeDot, Suggestion,
  Suggestions, Thread, Turn, View,
} from "./styledComponents";
import { useChatThread } from "./useChatThread";

type Props = {
  scope: ChatScope;
  document: string;
  /** Bold part of the scope line, such as "selection in §1 Problem statement". */
  scopeLabel: string;
  turns: ChatTurn[];
  /** Start by asking for a simpler explanation, unless the chat already has turns. */
  simplify?: boolean;
  onTurn: (turn: ChatTurn) => void;
  /** Reports the question being answered, null when there is none. */
  onPending?: (question: string | null) => void;
  /** Lets the parent focus the question box. */
  inputRef?: Ref<HTMLTextAreaElement>;
  /** Inactive threads stay mounted, so typed text and any running answer survive a switch. */
  hidden?: boolean;
  /** Accepts the rewrite: the new passage for a selection chat, the whole new document for a document chat. */
  onApply: (markdown: string) => Promise<void>;
  onInsertNote: (markdown: string) => Promise<void>;
};

/** One chat: scope line, the selected passage, the thread, the question box and the apply actions. */
export default function ChatThread(props: Props) {
  const { scope, scopeLabel, turns, inputRef, hidden = false } = props;
  const chat = useChatThread(props);
  const isDocument = scope.kind === "document";
  const hasAnswers = turns.length > 0;

  // Esc stops a streaming answer or rewrite in the visible thread.
  useEffect(() => {
    if (hidden || !chat.busy) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && chat.stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hidden, chat]);

  return (
    <View hidden={hidden} aria-label={scopeLabel}>
      <Scope>
        <ScopeDot $document={isDocument} />
        {t.chat.scope} <b>{scopeLabel}</b>
      </Scope>
      {scope.kind === "selection" && (
        <Quote>
          <QuoteText>{scope.selection}</QuoteText>
        </Quote>
      )}
      <Thread>
        {turns.map((turn, i) => (
          <Turn key={i}>
            <Question>{turn.question}</Question>
            <MarkdownView markdown={turn.answer} />
          </Turn>
        ))}
        {chat.pending && (
          <Turn>
            <Question>{chat.pending.question}</Question>
            {chat.pending.answer ? <MarkdownView markdown={chat.pending.answer} /> : <Muted>{t.chat.thinking}</Muted>}
          </Turn>
        )}
        {chat.error && <ErrorText role="alert">{chat.error}</ErrorText>}
        {chat.preview !== null && (
          <Turn aria-label={t.chat.previewHeading}>
            <PreviewHeading>{t.chat.previewHeading}</PreviewHeading>
            {chat.preview ? <MarkdownView markdown={chat.preview} /> : <Muted>{t.chat.merging}</Muted>}
            <PreviewActions>
              <Button $size="small" $primary onClick={chat.accept} disabled={chat.busy || chat.writing || !chat.preview}>
                {t.chat.accept}
              </Button>
              <Button $size="small" onClick={chat.discardPreview} disabled={chat.busy || chat.writing}>
                {t.chat.reject}
              </Button>
            </PreviewActions>
          </Turn>
        )}
        {isDocument && (
          <>
            <Hint>{t.chat.selectHint}</Hint>
            <Suggestions>
              {t.chat.suggestions.map((s) => (
                <Suggestion key={s} onClick={() => chat.ask(s)} disabled={chat.busy}>
                  {s}
                </Suggestion>
              ))}
            </Suggestions>
          </>
        )}
      </Thread>
      <InputBox>
        <Input
          ref={inputRef}
          rows={2}
          aria-label={t.chat.questionLabel}
          placeholder={chat.busy ? t.chat.busyPlaceholder : isDocument ? t.chat.docPlaceholder : t.chat.selectionPlaceholder}
          value={chat.input}
          onChange={(e) => chat.setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              chat.submit();
            }
          }}
        />
      </InputBox>
      <Actions>
        <Button $primary onClick={chat.merge} disabled={chat.busy || chat.writing || !hasAnswers}>
          {isDocument ? t.chat.applyDocument : t.chat.mergePassage}
        </Button>
        <Button onClick={chat.insertNote} disabled={chat.busy || chat.writing || !hasAnswers}>
          {t.chat.insertNote}
        </Button>
      </Actions>
    </View>
  );
}
