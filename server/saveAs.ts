import { isAbsolute, join, normalize } from "node:path";

const MARKDOWN = /\.(md|markdown)$/i;

/** Turn a user-typed save path into an absolute markdown file path, or throw a message the UI can show. */
export function resolveSavePath(input: string, homeDir: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Enter a file path, for example ~/notes/topic.md");
  const expanded = trimmed === "~" || trimmed.startsWith("~/") ? join(homeDir, trimmed.slice(1)) : trimmed;
  if (!isAbsolute(expanded)) throw new Error("Use an absolute path or one starting with ~/");
  const path = normalize(expanded);
  if (!MARKDOWN.test(path)) throw new Error("The file name must end in .md or .markdown");
  return path;
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** Writing files is only allowed from this machine, even when the server listens on the network. */
export const isLoopback = (address: string | undefined) => !!address && LOOPBACK.has(address);
