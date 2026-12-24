import { execFile, spawn, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { access, appendFile, mkdir, readFile, readdir, realpath, rename, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { buildRunCommand, createRunParser } from "./agent.ts";
import type { Doc, DocStore } from "./docStore.ts";
import { implementPrompt } from "./prompts.ts";
import type { StatusService } from "./status.ts";
import { ticketsOf, type PlannedTicket } from "./tickets.ts";

/**
 * Runs that implement an approved PRD with Claude Code. Each run works in a git worktree of the chosen repo,
 * so the user's own checkout is never touched. Everything is kept in files under the deep-read home folder.
 */

export type RunState = "running" | "finished" | "failed" | "stopped" | "interrupted";

export type Run = {
  id: string;
  docId: string;
  repoPath: string;
  worktree: string;
  branch: string;
  sessionId: string;
  state: RunState;
  /** Final agent message, or the error. */
  message?: string;
  startedAt: string;
  endedAt?: string;
  /** Shell commands the agent may run. */
  commands: string[];
  /** Every uncommitted path in the worktree, those of earlier runs included. */
  changedFiles: string[];
  /** Ticket id, absent for the whole PRD. */
  ticket?: string;
};

/** Runs saved before commands could be allowed lack both lists. */
type StoredRun = Omit<Run, "commands" | "changedFiles"> & Partial<Pick<Run, "commands" | "changedFiles">>;

export type RunLine = { n: number; at: string; kind: "text" | "tool"; text: string };

/** `repoPath` is where the ticket's repo was found and `commands` what was last allowed there. */
export type Ticket = PlannedTicket & { repoPath?: string; commands?: string[] };

export type RunSetup = { canStart: boolean; reason?: string; repoPath?: string; commands: string[]; tickets: Ticket[] };

type RepoSettings = Record<string, { commands: string[] }>;

const HTTP = {
  VALIDATION_FAILED: 400,
  REPO_INVALID: 400,
  COMMAND_INVALID: 400,
  TICKET_UNKNOWN: 400,
  TICKET_REQUIRED: 400,
  MESSAGE_INVALID: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  NOT_APPROVED: 409,
  DOCUMENT_CHANGED: 409,
  AGENT_UNSUPPORTED: 409,
  RUN_ACTIVE: 409,
  RUN_NOT_ACTIVE: 409,
  INTERNAL: 500,
} as const;
export type RunErrorCode = keyof typeof HTTP;

export class RunError extends Error {
  readonly code: RunErrorCode;
  constructor(code: RunErrorCode, message: string) {
    super(message);
    this.code = code;
  }
  get status() {
    return HTTP[this.code];
  }
}

const MULTI_REPO = "prd-multi-repo";
const MAX_COMMANDS = 20;
const MAX_COMMAND_LENGTH = 200;
const MAX_REPLY_LENGTH = 10_000;
/** How long a stopped agent gets to end by itself before it is killed. */
const STOP_GRACE_MS = 5000;

const exists = (path: string) => access(path).then(() => true, () => false);
const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

const execFileAsync = promisify(execFile);
const git = async (cwd: string, ...args: string[]) =>
  (await execFileAsync("git", ["-C", cwd, ...args], { maxBuffer: 64 * 1024 * 1024 })).stdout;

/** The path as git names it when it is the top folder of a repo, else undefined. */
async function gitRoot(path: string): Promise<string | undefined> {
  if (!isAbsolute(path)) return undefined;
  try {
    const root = (await git(path, "rev-parse", "--show-toplevel")).replace(/\r?\n$/, "");
    return (await realpath(root)) === (await realpath(path)) ? root : undefined;
  } catch {
    return undefined;
  }
}

async function requireRepo(path: unknown): Promise<string> {
  const root = typeof path === "string" ? await gitRoot(path.trim()) : undefined;
  if (!root) throw new RunError("REPO_INVALID", "The repo path must be the absolute path of a git repo's top folder.");
  await git(root, "rev-parse", "--verify", "--quiet", "HEAD").catch(() => {
    throw new RunError("REPO_INVALID", "The repo has no commit yet, so a run has nothing to start from.");
  });
  return root;
}

function requireCommands(value: unknown): string[] {
  if (value === undefined) return [];
  const invalid = (issue: string) => new RunError("COMMAND_INVALID", issue);
  if (!Array.isArray(value) || !value.every((c): c is string => typeof c === "string")) throw invalid("Commands must be a list of texts.");
  if (value.length > MAX_COMMANDS) throw invalid(`At most ${MAX_COMMANDS} commands are allowed.`);
  return value.map((raw) => {
    const command = raw.trim();
    if (!command || command.length > MAX_COMMAND_LENGTH) throw invalid(`Each command must have 1 to ${MAX_COMMAND_LENGTH} characters.`);
    // These would end the permission rule early and allow something else.
    if (/[\u0000-\u001f,()]/.test(command)) throw invalid(`Commands cannot contain a line break, comma or parenthesis: ${command}`);
    return command;
  });
}

/** Paths from `git status`, with every new file listed on its own. */
async function changedFilesIn(worktree: string): Promise<string[]> {
  const entries = (await git(worktree, "status", "--porcelain", "-z", "--untracked-files=all")).split("\0");
  const paths: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (!entries[i]) continue;
    paths.push(entries[i].slice(3));
    // A rename or copy is followed by the path it came from.
    if (/[RC]/.test(entries[i].slice(0, 2))) i++;
  }
  return paths;
}

async function writeJson(file: string, data: unknown) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID().slice(0, 8)}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, file);
}

/** Signals the agent and everything it started that is still in its process group. */
function signalGroup(child: ChildProcess, signal: NodeJS.Signals) {
  try {
    if (child.pid) process.kill(-child.pid, signal);
  } catch {
    // The group has already ended.
  }
}

/** `ending` is set once the process is gone and only its outcome is left to save. */
type Active = { run: Run; child: ChildProcess; done: Promise<Run>; stopping: boolean; ending: boolean };

type Deps = {
  store: DocStore;
  /** Null when document status is turned off, and then nothing counts as approved. */
  status: StatusService | null;
  /** Deep-read home folder, holding runs/, worktrees/ and repos.json. */
  home: string;
  agentName: string;
  model?: string;
};

export function createRunService({ store, status, home, agentName, model }: Deps) {
  const runsDir = join(home, "runs");
  const reposFile = join(home, "repos.json");
  const fileOf = (id: string) => join(runsDir, id, "run.json");
  const logOf = (id: string) => join(runsDir, id, "log.jsonl");

  const active = new Map<string, Active>();
  /** Documents with a run that is starting or active. */
  const busy = new Set<string>();
  let closing = false;

  /** Writes run one at a time, so an older state never lands on top of a newer one. */
  let queue: Promise<unknown> = Promise.resolve();
  function locked<T>(write: () => Promise<T>): Promise<T> {
    const next = queue.then(write);
    queue = next.catch(() => {});
    return next;
  }

  const save = (run: Run) => {
    const snapshot = { ...run };
    return locked(() => writeJson(fileOf(run.id), snapshot));
  };

  async function read(id: string): Promise<Run | undefined> {
    const current = active.get(id);
    if (current) return current.run;
    try {
      return { commands: [], changedFiles: [], ...(JSON.parse(await readFile(fileOf(id), "utf8")) as StoredRun) };
    } catch {
      return undefined;
    }
  }

  async function all(): Promise<Run[]> {
    const ids = await readdir(runsDir).catch(() => []);
    return (await Promise.all(ids.map(read))).filter((run): run is Run => run !== undefined);
  }

  /** Runs still marked running belong to a server that was killed. Done once, before the first request is answered. */
  let recovery: Promise<void> | undefined;
  const recovered = () =>
    (recovery ??= (async () => {
      const orphans = (await all()).filter((run) => run.state === "running");
      await Promise.all(
        orphans.map(async (run) => {
          const changedFiles = await changedFilesIn(run.worktree).catch(() => []);
          await save({ ...run, state: "interrupted", endedAt: new Date().toISOString(), changedFiles });
        }),
      );
    })());

  async function load(id: string): Promise<Run> {
    await recovered();
    const run = await read(id);
    if (!run) throw new RunError("NOT_FOUND", "Run does not exist");
    return run;
  }

  async function loadDoc(id: string): Promise<Doc> {
    const doc = await store.get(id);
    if (!doc) throw new RunError("NOT_FOUND", "Document does not exist");
    return doc;
  }

  async function readLines(id: string): Promise<RunLine[]> {
    const text = await readFile(logOf(id), "utf8").catch(() => "");
    return text.split("\n").flatMap((line) => {
      try {
        return line ? [JSON.parse(line) as RunLine] : [];
      } catch {
        // The last line may still be being written.
        return [];
      }
    });
  }

  async function readRepos(): Promise<RepoSettings> {
    try {
      const data: unknown = JSON.parse(await readFile(reposFile, "utf8"));
      return typeof data === "object" && data !== null ? (data as RepoSettings) : {};
    } catch {
      return {};
    }
  }

  const saveCommands = (repoPath: string, commands: string[]) =>
    locked(async () => writeJson(reposFile, { ...(await readRepos()), [repoPath]: { commands } }));

  /** Why this document cannot be implemented as it stands, or null. */
  async function blocker(doc: Doc): Promise<RunError | null> {
    if (doc.template !== "prd" && doc.template !== MULTI_REPO) return new RunError("NOT_APPROVED", "Only a PRD can be implemented.");
    if (!status) return new RunError("NOT_APPROVED", "Document status is turned off, so this PRD cannot be approved.");
    if ((await status.get(doc.id)).status !== "approved") return new RunError("NOT_APPROVED", "Set the status to Approved to implement this PRD.");
    if (agentName !== "claude") return new RunError("AGENT_UNSUPPORTED", `Runs need the claude agent, this server uses ${agentName}.`);
    return null;
  }

  /** Where the repo named in a ticket plan probably is. The user confirms it before anything starts. */
  async function suggestPath(doc: Doc, repo: string): Promise<string | undefined> {
    if (doc.repoPaths && Object.hasOwn(doc.repoPaths, repo)) return doc.repoPaths[repo];
    if (!doc.repoPath) return undefined;
    if (basename(doc.repoPath) === repo) return doc.repoPath;
    // The name comes from the document, so it must be a plain folder name.
    if (basename(repo) !== repo || repo === "." || repo === "..") return undefined;
    return gitRoot(join(dirname(doc.repoPath), repo));
  }

  async function setupOf(doc: Doc): Promise<RunSetup> {
    const repos = await readRepos();
    const commandsOf = (path?: string) => (path && Object.hasOwn(repos, path) ? repos[path].commands : []);
    const tickets = await Promise.all(
      ticketsOf(doc.markdown).map(async (ticket): Promise<Ticket> => {
        const repoPath = ticket.repo && (await suggestPath(doc, ticket.repo));
        return repoPath ? { ...ticket, repoPath, commands: commandsOf(repoPath) } : ticket;
      }),
    );
    let reason = (await blocker(doc))?.message;
    if (!reason && doc.template === MULTI_REPO && !tickets.length) reason = "This PRD has no ticket plan to pick a ticket from.";
    if (!reason && busy.has(doc.id)) reason = "A run is already in progress for this PRD.";
    return { canStart: !reason, reason, repoPath: doc.repoPath, commands: commandsOf(doc.repoPath), tickets };
  }

  async function worktreeFor(docId: string, repoPath: string) {
    const hash = createHash("sha256").update(repoPath).digest("hex").slice(0, 8);
    const path = join(home, "worktrees", `${docId}-${hash}`);
    const branch = `deep-read/${docId}`;
    try {
      if (await exists(join(path, ".git"))) {
        await git(path, "rev-parse", "--verify", "HEAD");
      } else {
        await mkdir(dirname(path), { recursive: true });
        // Git still lists a worktree whose folder was deleted by hand, and would refuse to add it again.
        await git(repoPath, "worktree", "remove", path).catch(() => {});
        const known = await git(repoPath, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).then(() => true, () => false);
        await git(repoPath, "worktree", "add", ...(known ? [path, branch] : ["-b", branch, path]));
      }
    } catch (err) {
      throw new RunError("REPO_INVALID", `The worktree ${path} could not be used: ${messageOf(err)}`);
    }
    return { path, branch };
  }

  function reserve(docId: string) {
    if (busy.has(docId)) throw new RunError("RUN_ACTIVE", "A run is already in progress for this PRD.");
    busy.add(docId);
  }

  /** Starts the agent and returns while it works. The outcome is saved when its process ends. */
  async function launch(run: Run, prompt: string, resume: boolean): Promise<Run> {
    let n = (await readLines(run.id)).at(-1)?.n ?? 0;
    let log: Promise<unknown> = Promise.resolve();
    const append = (kind: RunLine["kind"], text: string) => {
      const line: RunLine = { n: ++n, at: new Date().toISOString(), kind, text };
      log = log.then(() => appendFile(logOf(run.id), `${JSON.stringify(line)}\n`)).catch(() => {});
    };
    await save(run);
    if (closing) throw new RunError("INTERNAL", "The server is stopping.");
    if (resume) append("text", `You: ${prompt}`);

    const { cmd, args } = buildRunCommand({ sessionId: run.sessionId, resume, runDir: join(runsDir, run.id), commands: run.commands, model });
    const child = spawn(cmd, args, { cwd: run.worktree, stdio: ["pipe", "pipe", "pipe"], detached: true });
    const parser = createRunParser(run.worktree, append);
    let resolve: (run: Run) => void = () => {};
    const done = new Promise<Run>((r) => (resolve = r));
    const entry: Active = { run, child, done, stopping: false, ending: false };
    active.set(run.id, entry);

    let stderr = "";
    const finish = async (code: number | null, spawnError?: Error) => {
      if (entry.ending) return;
      entry.ending = true;
      parser.end();
      await log;
      const result = parser.result();
      const ok = code === 0 && !result?.isError;
      let message = result?.text;
      if (spawnError) {
        message = (await exists(run.worktree))
          ? `Claude Code could not be started: ${spawnError.message}`
          : `The worktree ${run.worktree} no longer exists.`;
      } else if (!ok && !entry.stopping) {
        message ||= stderr.trim() || `${cmd} ended with code ${code}`;
        if (/no conversation found/i.test(message)) {
          message = "The agent session is no longer on disk, so this run cannot be continued. Start a new run instead.";
        }
      }
      Object.assign(run, {
        message,
        changedFiles: await changedFilesIn(run.worktree).catch(() => []),
        endedAt: new Date().toISOString(),
        state: entry.stopping ? "stopped" : ok ? "finished" : "failed",
      });
      await save(run).catch((err) => console.error(`Run ${run.id} could not be saved: ${messageOf(err)}`));
      active.delete(run.id);
      busy.delete(run.docId);
      resolve(run);
    };

    child.stdout.setEncoding("utf8").on("data", (chunk: string) => parser.push(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr = (stderr + chunk).slice(-4000)));
    child.on("error", (err) => {
      if (child.pid === undefined) void finish(null, err);
    });
    // Whatever the agent left running would keep changing the worktree, and would hold its output open.
    child.on("exit", () => signalGroup(child, "SIGKILL"));
    child.on("close", (code) => void finish(code));
    // An agent that ends before reading its prompt is reported through its exit code.
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
    return run;
  }

  async function stop(id: string): Promise<Run> {
    await load(id);
    const entry = active.get(id);
    if (!entry) throw new RunError("RUN_NOT_ACTIVE", "The run is not in progress.");
    if (!entry.stopping && !entry.ending) {
      entry.stopping = true;
      const { child } = entry;
      const signal = (name: NodeJS.Signals) => child.exitCode === null && child.signalCode === null && signalGroup(child, name);
      // Saved first, so a server that is killed while waiting still leaves the run as stopped.
      await save({ ...entry.run, state: "stopped" }).catch(() => {});
      signal("SIGTERM");
      const timer = setTimeout(() => signal("SIGKILL"), STOP_GRACE_MS);
      void entry.done.then(() => clearTimeout(timer));
    }
    return entry.done;
  }

  return {
    /** What the start dialog needs, and every run of the document, newest first. */
    async list(docId: string): Promise<{ setup: RunSetup; runs: Run[] }> {
      await recovered();
      const doc = await loadDoc(docId);
      const runs = (await all()).filter((run) => run.docId === docId).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      return { setup: await setupOf(doc), runs };
    },

    async start(docId: string, input: { repoPath?: unknown; updatedAt?: unknown; commands?: unknown; ticket?: unknown }): Promise<Run> {
      await recovered();
      const doc = await loadDoc(docId);
      const blocked = await blocker(doc);
      if (blocked) throw blocked;
      if (input.updatedAt !== doc.updatedAt) {
        throw new RunError("DOCUMENT_CHANGED", "The PRD changed since you opened it. Reload the page and read it again.");
      }
      const repoPath = await requireRepo(input.repoPath);
      const multiRepo = doc.template === MULTI_REPO;
      const ticket = ticketsOf(doc.markdown).find((entry) => entry.id === input.ticket);
      if (input.ticket !== undefined && !ticket) throw new RunError("TICKET_UNKNOWN", "The ticket is not in the ticket plan.");
      if (multiRepo && !ticket) throw new RunError("TICKET_REQUIRED", "Pick a ticket, a multi-repo PRD is implemented one repo at a time.");
      const commands = requireCommands(input.commands);

      reserve(docId);
      try {
        await store.setRepoPath(docId, repoPath, ticket?.repo);
        if (input.commands !== undefined) await saveCommands(repoPath, commands);
        const { path: worktree, branch } = await worktreeFor(docId, repoPath);
        const id = randomUUID().slice(0, 8);
        const prdFile = join(runsDir, id, "prd.md");
        await mkdir(dirname(prdFile), { recursive: true });
        await writeFile(prdFile, doc.markdown);
        const run: Run = {
          id, docId, repoPath, worktree, branch, sessionId: randomUUID(), state: "running", startedAt: new Date().toISOString(),
          commands, changedFiles: [], ...(ticket && { ticket: ticket.id }),
        };
        const prompt = implementPrompt({ prdFile, commands, ticket: ticket && `${ticket.id} ${ticket.name}`.trim(), multiRepo });
        return await launch(run, prompt, false);
      } catch (err) {
        busy.delete(docId);
        throw err;
      }
    },

    async lines(id: string, after: number): Promise<{ state: RunState; lines: RunLine[] }> {
      // The state is taken first. Once it is no longer running, every line is already on disk.
      const { state } = await load(id);
      return { state, lines: (await readLines(id)).filter((line) => line.n > after) };
    },

    stop,

    /** Continues the run's agent session with a message from the user. */
    async reply(id: string, message: unknown): Promise<Run> {
      const run = await load(id);
      if (typeof message !== "string" || !message.trim() || message.length > MAX_REPLY_LENGTH) {
        throw new RunError("MESSAGE_INVALID", `The reply must have 1 to ${MAX_REPLY_LENGTH} characters.`);
      }
      reserve(run.docId);
      try {
        return await launch({ ...run, state: "running", message: undefined, endedAt: undefined }, message, true);
      } catch (err) {
        busy.delete(run.docId);
        throw err;
      }
    },

    /** Stops every active run and waits until their processes have ended. */
    async stopAll(): Promise<void> {
      closing = true;
      await Promise.all([...active.keys()].map((id) => stop(id).catch(() => {})));
    },
  };
}

export type RunService = ReturnType<typeof createRunService>;
