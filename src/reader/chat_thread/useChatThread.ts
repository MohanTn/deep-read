import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { api, type AskBody, type ChatScope } from "../../lib/api";
import { noteMarkdown, stripWrappingFence, type Turn } from "../../lib/blocks";

type Phase = "idle" | "asking" | "merging";

type Args = {
  scope: ChatScope;
  document: string;
  /** The finished turns, owned by the parent. They are the only history the agent gets. */
  turns: Turn[];
  /** Start by asking for a simpler explanation, unless the chat already has turns. */
  simplify?: boolean;
  onTurn: (turn: Turn) => void;
  /** Reports the question being answered, null when there is none. */
  onPending?: (question: string | null) => void;
  /** Both write to the document, and reject with the reason when they cannot. */
  onApply: (markdown: string) => Promise<void>;
  onInsertNote: (markdown: string) => Promise<void>;
};

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** One chat thread: questions and streamed answers, then a rewrite of the passage or the whole document. */
export function useChatThread({ scope, document, turns, simplify, onTurn, onPending, onApply, onInsertNote }: Args) {
  const [pending, setPending] = useState<Turn | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  /** An accepted rewrite or a note is on its way to the document. */
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  const [input, setInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const body = (mode: "ask" | "simplify" | "merge", question: string, history: Turn[]): AskBody =>
    scope.kind === "selection"
      ? { mode, document, passage: scope.passage, selection: scope.selection, question, history }
      : { mode, document, question, history };

  const run = async (mode: "ask" | "simplify" | "merge", question: string, history: Turn[]) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    // Only the latest run may touch state, an aborted one stays silent.
    const current = () => abortRef.current === ctrl;
    setError("");
    setPhase(mode === "merge" ? "merging" : "asking");
    if (mode === "merge") setPreview("");
    else setPending({ question, answer: "" });
    try {
      const text = await api.ask(
        body(mode, question, history),
        (partial) => {
          if (!current()) return;
          if (mode === "merge") setPreview(partial);
          else setPending({ question, answer: partial });
        },
        ctrl.signal,
      );
      if (!current()) return;
      if (mode === "merge") setPreview(stripWrappingFence(text));
      else {
        onTurn({ question, answer: text.trim() });
        setPending(null);
      }
    } catch (err) {
      if (!current() || ctrl.signal.aborted) return;
      setError(`${t.chat.errorPrefix} ${messageOf(err)}`);
      if (mode === "merge") setPreview(null);
      else setPending(null);
    } finally {
      if (current()) setPhase("idle");
    }
  };

  useEffect(() => {
    if (simplify && turns.length === 0) run("simplify", t.chat.simplifyQuestion, []);
    return () => abortRef.current?.abort();
    // Runs once per thread, every session has its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pendingQuestion = pending?.question ?? null;
  useEffect(() => {
    onPending?.(pendingQuestion);
    // Only a new question matters, the callback changes on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuestion]);

  const ask = (text: string) => {
    const question = text.trim();
    if (!question || phase !== "idle") return;
    setInput("");
    run("ask", question, turns);
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(null);
    if (phase === "merging") setPreview(null);
    setPhase("idle");
  };

  const write = async (action: () => Promise<void>) => {
    setError("");
    setWriting(true);
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setWriting(false);
    }
  };

  /** The rewrite stays on screen when it could not be written. */
  const accept = () => {
    if (!preview) return;
    write(async () => {
      await onApply(preview);
      setPreview(null);
    });
  };

  return {
    pending,
    preview,
    busy: phase !== "idle",
    writing,
    error,
    input,
    setInput,
    submit: () => ask(input),
    ask,
    stop,
    merge: () => run("merge", "", turns),
    discardPreview: () => setPreview(null),
    accept,
    insertNote: () => write(() => onInsertNote(noteMarkdown(turns))),
  };
}
