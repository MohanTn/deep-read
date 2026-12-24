import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Doc, type RunLine, type RunOverview, type RunRequest } from "../../lib/api";

const POLL_MS = 2000;

/** What is open below the buttons: nothing, the start form, or the runs of this document. */
type Open = "none" | "form" | "runs";

/** Runs of the open PRD. The selected one is followed even while the panel is closed. */
export function useRunControl(doc: Doc) {
  const [overview, setOverview] = useState<RunOverview | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [log, setLog] = useState<{ runId: string; lines: RunLine[] } | null>(null);
  const [open, setOpen] = useState<Open>("none");
  const wrapperRef = useRef<HTMLDivElement>(null);

  // A failed load keeps what is shown. When runs are turned off nothing was ever loaded, and the control stays hidden.
  const reload = useCallback(() => api.listRuns(doc.id).then(setOverview, () => {}), [doc.id]);

  // A status change replaces the document, and may allow or forbid a run.
  useEffect(() => void reload(), [reload, doc]);

  const run = overview?.runs.find((r) => r.id === selectedId) ?? overview?.runs[0] ?? null;
  const runId = run?.id;
  const state = run?.state;

  useEffect(() => {
    if (!runId) return;
    let last = 0;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let again = state === "running";
      try {
        const next = await api.runLines(runId, last);
        if (cancelled) return;
        const fresh = last === 0;
        setLog((prev) => ({ runId, lines: fresh || prev?.runId !== runId ? next.lines : [...prev.lines, ...next.lines] }));
        last = next.lines.at(-1)?.n ?? last;
        // A new state is shown once the run is loaded again, which also starts this effect anew.
        if (next.state !== state) void reload();
        again = next.state === "running" || next.state !== state;
      } catch {
        // The server may be restarting, so a run in progress is asked for again.
      }
      if (again && !cancelled) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [runId, state, reload]);

  useEffect(() => {
    if (open === "none") return;
    const onDown = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen("none");
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen("none");
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return {
    wrapperRef,
    setup: overview?.setup ?? null,
    runs: overview?.runs ?? [],
    run,
    lines: log && log.runId === runId ? log.lines : [],
    open,
    toggle: (what: Exclude<Open, "none">) => setOpen((now) => (now === what ? "none" : what)),
    close: () => setOpen("none"),
    select: setSelectedId,
    start: async (input: Omit<RunRequest, "updatedAt">) => {
      const started = await api.startRun(doc.id, { ...input, updatedAt: doc.updatedAt });
      await reload();
      setSelectedId(started.id);
      setOpen("runs");
    },
    stop: async (id: string) => {
      await api.stopRun(id);
      await reload();
    },
    reply: async (id: string, message: string) => {
      await api.replyToRun(id, message);
      await reload();
    },
  };
}
