import { useEffect } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import {
  Actions, ErrorText, Hint, Input, InputBox, Muted, PreviewActions, PreviewHeading, Question, Quote, QuoteText, Scope, ScopeDot, Suggestion,
  Suggestions, Thread, Turn, View,
} from "./styledComponents";
import { useChatThread, type ChatScope } from "./useChatThread";

type Props = {
  scope: ChatScope;
  document: string;
  /** Bold part of the scope line, such as "selection in §1 Problem statement". */
  scopeLabel: string;
  /** Inactive tabs stay mounted, so their thread and any running answer survive a tab switch. */
  hidden?: boolean;
  /** Accepts the rewrite: the new passage for a selection chat, the whole new document for a document chat. */
  onApply: (markdown: string) => void;
  onInsertNote: (markdown: string) => void;
};

/** One chat tab: scope line, the selected passage, the thread, the question box and the apply actions. */
export default function ChatThread({ scope, document, scopeLabel, hidden = false, onApply, onInsertNote }: Props) {
  const chat = useChatThread(scope, document);
  const isDocument = scope.kind === "document";
  const hasAnswers = chat.turns.length > 0;

  // Esc stops a streaming answer or rewrite in the visible tab.
  useEffect(() => {
    if (hidden || !chat.busy) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && chat.stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hidden, chat]);

  return (
    <View role="tabpanel" hidden={hidden} aria-label={scopeLabel}>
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
        {chat.turns.map((turn, i) => (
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
        {chat.error && (
          <ErrorText role="alert">
            {t.chat.errorPrefix} {chat.error}
          </ErrorText>
        )}
        {chat.preview !== null && (
          <Turn aria-label={t.chat.previewHeading}>
            <PreviewHeading>{t.chat.previewHeading}</PreviewHeading>
            {chat.preview ? <MarkdownView markdown={chat.preview} /> : <Muted>{t.chat.merging}</Muted>}
            <PreviewActions>
              <Button $size="small" $primary onClick={() => chat.preview && onApply(chat.preview)} disabled={chat.busy || !chat.preview}>
                {t.chat.accept}
              </Button>
              <Button $size="small" onClick={chat.discardPreview} disabled={chat.busy}>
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
          rows={2}
          aria-label={t.chat.questionLabel}
          placeholder={chat.busy ? t.chat.busyPlaceholder : isDocument ? t.chat.docPlaceholder : t.chat.selectionPlaceholder}
          value={chat.input}
          autoFocus={!isDocument}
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
        <Button $primary onClick={chat.merge} disabled={chat.busy || !hasAnswers}>
          {isDocument ? t.chat.applyDocument : t.chat.mergePassage}
        </Button>
        <Button onClick={() => onInsertNote(chat.note)} disabled={chat.busy || !hasAnswers}>
          {t.chat.insertNote}
        </Button>
      </Actions>
    </View>
  );
}
