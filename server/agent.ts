import { spawn } from "node:child_process";

export type AgentName = "claude" | "pi" | "copilot";

export type AgentCommand = { cmd: string; args: string[]; stdin?: string; streamJson?: boolean };

export type RunAgent = (prompt: string, onChunk: (text: string) => void, signal: AbortSignal) => Promise<void>;

export function resolveAgent(value: string | undefined): AgentName {
  if (value === "pi" || value === "copilot") return value;
  return "claude";
}

export function buildAgentCommand(agent: AgentName, prompt: string, model?: string): AgentCommand {
  const modelArgs = model ? ["--model", model] : [];
  switch (agent) {
    case "claude":
      // Prompt goes through stdin so long documents never hit the argv size limit.
      // stream-json with partial messages is what makes the answer arrive token by token.
      return {
        cmd: "claude",
        args: [
          "-p", "--output-format", "stream-json", "--include-partial-messages", "--verbose",
          "--tools", "", "--no-session-persistence", ...modelArgs,
        ],
        stdin: prompt,
        streamJson: true,
      };
    case "pi":
      return { cmd: "pi", args: ["-p", "--no-tools", "--no-session", ...modelArgs, prompt] };
    case "copilot":
      return { cmd: "copilot", args: ["-p", prompt, "-s", "--no-color", ...modelArgs] };
  }
}

/** Parses Claude Code stream-json lines into text deltas, falling back to the final result. */
export function createStreamJsonParser(onChunk: (text: string) => void) {
  let buffer = "";
  let sawDelta = false;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let msg: unknown;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    if (typeof msg !== "object" || msg === null) return;
    const m = msg as { type?: string; result?: unknown; event?: { type?: string; delta?: { type?: string; text?: unknown } } };
    const delta = m.event?.delta;
    if (m.type === "stream_event" && m.event?.type === "content_block_delta" && delta?.type === "text_delta" && typeof delta.text === "string") {
      sawDelta = true;
      onChunk(delta.text);
    } else if (m.type === "result" && !sawDelta && typeof m.result === "string") {
      onChunk(m.result);
    }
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

export function createAgentRunner(agent: AgentName, model?: string): RunAgent {
  return (prompt, onChunk, signal) =>
    new Promise((resolve, reject) => {
      const { cmd, args, stdin, streamJson } = buildAgentCommand(agent, prompt, model);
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
