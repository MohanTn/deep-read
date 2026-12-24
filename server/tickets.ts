import { proseLines } from "./templates.ts";

/** A row of the "Ticket plan" table. `repo` is set when the table has a Repo column. */
export type PlannedTicket = { id: string; name: string; repo?: string };

const HEADING = /^##\s+(?:\d+\.\s+)?Ticket plan\s*$/i;

/** The cells of a table row, without bold or code marks. */
function cellsOf(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, "|").replace(/\*\*|`/g, "").trim());
}

/** Tickets of a PRD, in plan order. Empty when it has no ticket plan. */
export function ticketsOf(markdown: string): PlannedTicket[] {
  const lines = proseLines(markdown);
  const from = lines.findIndex((line) => HEADING.test(line)) + 1;
  if (!from) return [];
  const rows: string[] = [];
  for (const line of lines.slice(from)) {
    if (/^##\s/.test(line)) break;
    if (line.trimStart().startsWith("|")) rows.push(line);
    else if (rows.length) break;
  }
  const [header, , ...body] = rows.map(cellsOf);
  if (!header) return [];
  const repoColumn = header.findIndex((cell) => cell.toLowerCase() === "repo");
  const tickets = new Map<string, PlannedTicket>();
  for (const cells of body) {
    const match = cells[0]?.match(/^(\S+)\s*(.*)$/);
    if (!match || tickets.has(match[1])) continue;
    const repo = repoColumn >= 0 ? cells[repoColumn] : "";
    tickets.set(match[1], { id: match[1], name: match[2], ...(repo && { repo }) });
  }
  return [...tickets.values()];
}
