import type { IncomingMessage } from "node:http";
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

const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalUrl(url: string): boolean {
  try {
    return LOCAL_NAMES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

type RequestOrigin = Pick<IncomingMessage, "headers" | "method"> & { socket: { remoteAddress?: string } };

/**
 * Whether a request comes from this machine and from the reader itself. Any website open in the browser can send
 * requests to 127.0.0.1, so the Host and Origin names are checked too. A POST must be JSON, which other sites cannot
 * send unless the server agrees first.
 */
export function isLocalRequest({ socket, headers, method }: RequestOrigin): boolean {
  if (!isLoopback(socket.remoteAddress) || !isLocalUrl(`http://${headers.host}`)) return false;
  // Browsers leave Origin out of same-origin GET requests.
  if (headers.origin !== undefined && !isLocalUrl(headers.origin)) return false;
  return method !== "POST" || headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json";
}
