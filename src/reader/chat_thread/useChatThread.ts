import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { api, type AskBody } from "../../lib/api";
import { noteMarkdown, stripWrappingFence, type Turn } from "../../lib/blocks";

/** What the chat covers. A selection chat carries its passage and selected text, a document chat neither. */
export type ChatScope = { kind: "document" } | { kind: "selection"; passage: string; selection: string; simplify?: boolean };

type Phase = "idle" | "asking" | "merging";

/** One chat thread: questions and streamed answers, then a rewrite of the passage or the whole document. */
export function useChatThread(scope: ChatScope, document: string) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState<Turn | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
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
        setTurns((prev) => [...prev, { question, answer: text.trim() }]);
        setPending(null);
      }
    } catch (err) {
      if (!current() || ctrl.signal.aborted) return;
      setError(err instanceof Error ? err.message : String(err));
      if (mode === "merge") setPreview(null);
      else setPending(null);
    } finally {
      if (current()) setPhase("idle");
    }
  };

  useEffect(() => {
    if (scope.kind === "selection" && scope.simplify) run("simplify", t.chat.simplifyQuestion, []);
    return () => abortRef.current?.abort();
    // Runs once per thread, the parent remounts a selection thread for a new selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  return {
    turns,
    pending,
    preview,
    phase,
    busy: phase !== "idle",
    error,
    input,
    setInput,
    submit: () => ask(input),
    ask,
    stop,
    merge: () => run("merge", "", turns),
    discardPreview: () => setPreview(null),
    note: noteMarkdown(turns),
  };
}
