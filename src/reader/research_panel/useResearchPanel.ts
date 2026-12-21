import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { api } from "../../lib/api";
import { parseResearch, researchLog, type ResearchResult } from "../../lib/research";

type Phase = "running" | "done" | "stopped" | "error";

/** Runs one research call. With a passage the agent checks only that passage. */
export function useResearchPanel(document: string, passage?: string) {
  const [phase, setPhase] = useState<Phase>("running");
  const [log, setLog] = useState("");
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    api
      .ask(passage ? { mode: "research", document, passage } : { mode: "research", document }, (text) => !ctrl.signal.aborted && setLog(researchLog(text)), ctrl.signal)
      .then((text) => {
        if (ctrl.signal.aborted) return;
        const parsed = parseResearch(text);
        setLog(researchLog(text));
        setResult(parsed);
        setError(parsed ? "" : t.research.noDocument);
        setPhase(parsed ? "done" : "error");
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setPhase("error");
      });
    return () => ctrl.abort();
    // Runs once per panel, the parent remounts it for a new research run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => {
    abortRef.current?.abort();
    setPhase("stopped");
  };

  return { phase, log, result, error, stop };
}
