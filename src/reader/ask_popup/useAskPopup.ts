import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { api } from "../../lib/api";
import { noteMarkdown, stripWrappingFence, type Turn } from "../../lib/blocks";
import type { PopupRequest } from "../document_view/types";

type Args = { request: PopupRequest; document: string; passage: string };

type Phase = "idle" | "asking" | "merging";

export function useAskPopup({ request, document, passage }: Args) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState<Turn | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [input, setInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);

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
        { mode, document, passage, selection: request.selection.text, question, history },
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
    if (request.mode === "simplify") run("simplify", t.popup.simplifyQuestion, []);
    return () => abortRef.current?.abort();
    // Runs once per popup, the parent remounts the popup for a new selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () => {
    const question = input.trim();
    if (!question || phase !== "idle") return;
    setInput("");
    run("ask", question, turns);
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(null);
    setPhase("idle");
  };

  return {
    turns,
    pending,
    preview,
    phase,
    error,
    input,
    setInput,
    submit,
    stop,
    merge: () => run("merge", "", turns),
    discardPreview: () => setPreview(null),
    note: noteMarkdown(turns),
  };
}
