import { useState } from "react";
import type { Run, RunRequest, RunSetup } from "../../../lib/api";

/** Value of the ticket picker for the whole PRD. Ticket ids are never empty. */
export const WHOLE = "";

/** The first ticket without a finished run, or the last one when all have run. */
function nextTicket({ tickets }: RunSetup, runs: Run[]): string {
  const finished = new Set(runs.filter((r) => r.state === "finished").map((r) => r.ticket));
  return (tickets.find((ticket) => !finished.has(ticket.id)) ?? tickets.at(-1))?.id ?? WHOLE;
}

export function useStartForm(setup: RunSetup, runs: Run[], onStart: (input: Omit<RunRequest, "updatedAt">) => Promise<void>) {
  const [ticketId, setTicketId] = useState(() => nextTicket(setup, runs));
  /** What the user typed, null while the suggestion for the chosen ticket stands. */
  const [typedPath, setTypedPath] = useState<string | null>(null);
  const [typedCommands, setTypedCommands] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const ticket = setup.tickets.find((entry) => entry.id === ticketId);
  const suggested = ticket?.repo ? ticket : setup;
  const repoPath = typedPath ?? suggested.repoPath ?? "";
  const commands = typedCommands ?? (suggested.commands ?? []).join("\n");

  const start = async () => {
    setStarting(true);
    setError("");
    try {
      await onStart({
        repoPath: repoPath.trim(),
        commands: commands.split("\n").map((c) => c.trim()).filter(Boolean),
        ...(ticket && { ticket: ticket.id }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStarting(false);
    }
  };

  return {
    ticketId,
    /** Another ticket may be in another repo, so what was typed for the last one no longer applies. */
    pickTicket: (id: string) => {
      setTicketId(id);
      const next = setup.tickets.find((entry) => entry.id === id);
      if (next?.repo === ticket?.repo) return;
      setTypedPath(null);
      setTypedCommands(null);
    },
    repoPath,
    setRepoPath: setTypedPath,
    commands,
    setCommands: setTypedCommands,
    starting,
    error,
    start,
  };
}
