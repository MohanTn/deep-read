import { spawn } from "node:child_process";
import { isAbsolute, relative } from "node:path";

export type AgentName = "claude" | "pi" | "copilot";

export type AgentCommand = { cmd: string; args: string[]; stdin?: string; streamJson?: boolean };

export type RunOptions = { web?: boolean };

export type RunAgent = (
  prompt: string,
  onChunk: (text: string) => void,
  signal: AbortSignal,
  options?: RunOptions,
) => Promise<void>;

/** Tools a deep research run may use. Read-only web access, nothing that touches the machine. */
const WEB_TOOLS = "WebSearch,WebFetch";

export function resolveAgent(value: string | undefined): AgentName {
  if (value === "pi" || value === "copilot") return value;
  return "claude";
}

export function buildAgentCommand(agent: AgentName, prompt: string, model?: string, options: RunOptions = {}): AgentCommand {
  const modelArgs = model ? ["--model", model] : [];
  switch (agent) {
    case "claude": {
      const toolArgs = options.web ? ["--tools", WEB_TOOLS, "--allowedTools", WEB_TOOLS] : ["--tools", ""];
      // Prompt goes through stdin so long documents never hit the argv size limit.
      // stream-json with partial messages is what makes the answer arrive token by token.
      return {
        cmd: "claude",
        args: [
          "-p", "--output-format", "stream-json", "--include-partial-messages", "--verbose",
          ...toolArgs, "--no-session-persistence", ...modelArgs,
        ],
        stdin: prompt,
        streamJson: true,
      };
    }
    case "pi":
      // Research runs keep pi's own configured tools, so a web search extension can be used.
      return { cmd: "pi", args: ["-p", ...(options.web ? [] : ["--no-tools"]), "--no-session", ...modelArgs, prompt] };
    case "copilot": {
      const webArgs = options.web ? ["--allow-tool", "web_fetch", "--allow-all-urls"] : [];
      return { cmd: "copilot", args: ["-p", prompt, "-s", "--no-color", ...webArgs, ...modelArgs] };
    }
  }
}

type RunCommandInput = { sessionId: string; resume: boolean; runDir: string; commands: string[]; model?: string };

/**
 * The Claude Code command that implements a PRD, with the prompt expected on stdin. It may edit files in its working
 * folder and run the listed commands. Nobody is there to answer a permission prompt, so the rest is denied.
 */
export function buildRunCommand({ sessionId, resume, runDir, commands, model }: RunCommandInput): AgentCommand {
  return {
    cmd: "claude",
    args: [
      "-p", "--output-format", "stream-json", "--verbose",
      resume ? "--resume" : "--session-id", sessionId,
      "--add-dir", runDir,
      "--permission-mode", "acceptEdits", "--permission-prompts", "none",
      ...(model ? ["--model", model] : []),
      ...(commands.length ? ["--allowedTools", ...commands.map((c) => `Bash(${c})`)] : []),
    ],
  };
}

/** Calls `onMessage` with each JSON object of a line based stream, however the stream is cut into chunks. */
function createJsonLines(onMessage: (message: object) => void) {
  let buffer = "";
  const handle = (line: string) => {
    if (!line.trim()) return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (typeof message === "object" && message !== null) onMessage(message);
  };
  return {
    push(chunk: string) {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handle);
    },
    end() {
      handle(buffer);
      buffer = "";
    },
  };
}

/** Input fields that say what a tool call is about, most telling first. */
const TOOL_SUBJECT = ["file_path", "notebook_path", "path", "command", "pattern", "query", "url", "description"];
const MAX_SUBJECT = 200;

/** "Edit server/index.ts", with files named relative to the folder the agent works in. */
function toolText(name: string, input: Record<string, unknown>, cwd: string): string {
  const field = TOOL_SUBJECT.find((key) => typeof input[key] === "string" && input[key]);
  if (!field) return name;
  let subject = String(input[field]).split("\n")[0];
  if (field !== "command" && isAbsolute(subject)) {
    const inside = relative(cwd, subject);
    if (inside && !inside.startsWith("..")) subject = inside;
  }
  return `${name} ${subject.slice(0, MAX_SUBJECT)}`;
}

type ContentBlock = { type?: string; text?: unknown; name?: unknown; input?: unknown };

/** Turns the stream-json output of a run into log lines, and keeps its final result. */
export function createRunParser(cwd: string, onLine: (kind: "text" | "tool", text: string) => void) {
  let result: { text?: string; isError: boolean } | undefined;
  const lines = createJsonLines((message) => {
    const m = message as { type?: string; message?: { content?: unknown }; result?: unknown; errors?: unknown; is_error?: unknown };
    if (m.type === "assistant" && Array.isArray(m.message?.content)) {
      for (const block of m.message.content as ContentBlock[]) {
        if (block.type === "text" && typeof block.text === "string" && block.text.trim()) onLine("text", block.text.trim());
        if (block.type === "tool_use") onLine("tool", toolText(String(block.name), (block.input ?? {}) as Record<string, unknown>, cwd));
      }
    } else if (m.type === "result") {
      const errors = Array.isArray(m.errors) ? m.errors.join("\n") : "";
      result = { text: (typeof m.result === "string" && m.result) || errors || undefined, isError: m.is_error === true };
    }
  });
  return { ...lines, result: () => result };
}

/** Parses Claude Code stream-json lines into text deltas, falling back to the final result. */
export function createStreamJsonParser(onChunk: (text: string) => void) {
  let sawDelta = false;
  return createJsonLines((msg) => {
    const m = msg as { type?: string; result?: unknown; event?: { type?: string; delta?: { type?: string; text?: unknown } } };
    const delta = m.event?.delta;
    if (m.type === "stream_event" && m.event?.type === "message_start" && sawDelta) {
      // A tool-using run has several assistant turns, keep their texts apart.
      onChunk("\n\n");
    } else if (m.type === "stream_event" && m.event?.type === "content_block_delta" && delta?.type === "text_delta" && typeof delta.text === "string") {
      sawDelta = true;
      onChunk(delta.text);
    } else if (m.type === "result" && !sawDelta && typeof m.result === "string") {
      onChunk(m.result);
    }
  });
}

export function createAgentRunner(agent: AgentName, model?: string): RunAgent {
  return (prompt, onChunk, signal, options) =>
    new Promise((resolve, reject) => {
      const { cmd, args, stdin, streamJson } = buildAgentCommand(agent, prompt, model, options);
      const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"], signal });
      const parser = streamJson ? createStreamJsonParser(onChunk) : null;
      let stderr = "";
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => (parser ? parser.push(chunk) : onChunk(chunk)));
      child.stdout.on("end", () => parser?.end());
      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      child.on("error", (err) => (signal.aborted ? resolve() : reject(err)));
      child.on("close", (code) => {
        if (code === 0 || signal.aborted) resolve();
        else reject(new Error(stderr.trim() || `${cmd} exited with code ${code}`));
      });
      child.stdin.end(stdin ?? "");
    });
}
