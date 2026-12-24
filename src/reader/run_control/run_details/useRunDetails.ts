import { useEffect, useRef, useState } from "react";
import { t } from "../../../I18n";
import type { Run, RunLine } from "../../../lib/api";

/** Quoted only when needed, so the usual path stays readable. */
const shellWord = (text: string) => (/^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", `'\\''`)}'`);

export const resumeCommand = ({ worktree, sessionId }: Run) => `cd ${shellWord(worktree)} && claude --resume ${sessionId}`;

type Actions = { onStop: (id: string) => Promise<void>; onReply: (id: string, message: string) => Promise<void> };

export function useRunDetails(run: Run, lines: RunLine[], { onStop, onReply }: Actions) {
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState<"stop" | "reply" | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const logRef = useRef<HTMLOListElement>(null);

  // Keep the newest step in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lines]);

  const act = async (what: "stop" | "reply", action: () => Promise<void>) => {
    setPending(what);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  };

  return {
    logRef,
    reply,
    setReply,
    pending,
    error,
    copied,
    stop: () => act("stop", () => onStop(run.id)),
    send: () =>
      act("reply", async () => {
        await onReply(run.id, reply.trim());
        setReply("");
      }),
    copy: () =>
      Promise.resolve()
        .then(() => navigator.clipboard.writeText(resumeCommand(run)))
        .then(
          () => setCopied(t.runs.details.copied),
          () => setCopied(t.runs.details.copyFailed),
        ),
  };
}
