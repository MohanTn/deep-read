#!/usr/bin/env node
// deep-read CLI: `deep-read open <file.md|-> [--title T]` pushes a markdown explanation
// to the local deep-read server (starting it if needed) and opens it in the browser.
import { execFileSync, spawn } from "node:child_process";
import { openSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.DEEPREAD_PORT ?? 4777);
const base = `http://127.0.0.1:${port}`;
const serverEntry = fileURLToPath(new URL("../server/index.ts", import.meta.url));
const templatesEntry = fileURLToPath(new URL("../server/templates.ts", import.meta.url));
const home = process.env.DEEPREAD_HOME ?? join(homedir(), ".deep-read");

const usage = `Usage:
  deep-read open <file.md | -> [--title "Title"] [--template <id>] [--no-browser]
  deep-read templates              list the document templates
  deep-read template <id>          print a template's markdown skeleton
  deep-read serve
  deep-read stop
Env: DEEPREAD_PORT (4777), DEEPREAD_AGENT (claude | pi | copilot), DEEPREAD_MODEL, DEEPREAD_HOME, DEEPREAD_HOST (127.0.0.1, use 0.0.0.0 to serve the network), DEEPREAD_SURGICAL_EDITS (on, set 0 to turn off in-place edits), DEEPREAD_RUNS (on, set 0 to turn off implementing PRDs)`;

async function healthy() {
  try {
    return (await fetch(`${base}/api/health`)).ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await healthy()) return;
  mkdirSync(home, { recursive: true });
  const log = openSync(join(home, "server.log"), "a");
  spawn(process.execPath, [serverEntry], { detached: true, stdio: ["ignore", log, log], env: process.env }).unref();
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await healthy()) return;
  }
  throw new Error(`server did not start, see ${join(home, "server.log")}`);
}

function readInput(file) {
  return file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
}

/** Git root of the current folder. The document itself is often in a temp folder that says nothing about the repo. */
function gitRoot() {
  try {
    const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return root.replace(/\r?\n$/, "") || undefined;
  } catch {
    return undefined;
  }
}

async function findTemplate(id) {
  const { loadTemplate } = await import(templatesEntry);
  const template = id && (await loadTemplate(id));
  if (!template) throw new Error(`unknown template "${id ?? ""}". Run \`deep-read templates\` to list them.`);
  return template;
}

function openBrowser(url) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open";
  spawn(cmd, [url], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

async function main(argv) {
  const [command, ...rest] = argv;
  if (command === "serve") {
    const { startServer } = await import(serverEntry);
    startServer();
    return;
  }
  if (command === "stop") {
    const health = await fetch(`${base}/api/health`).then((r) => r.json(), () => null);
    if (!health) return console.log("deep-read is not running");
    process.kill(health.pid);
    return console.log(`Stopped deep-read (pid ${health.pid})`);
  }
  if (command === "templates") {
    const { loadTemplates } = await import(templatesEntry);
    for (const t of await loadTemplates()) console.log(`${t.id.padEnd(15)} ${t.name}. ${t.description}`);
    return;
  }
  if (command === "template" && rest[0]) {
    process.stdout.write((await findTemplate(rest[0])).body);
    return;
  }
  if (command !== "open" || !rest[0]) {
    console.log(usage);
    process.exit(command ? 1 : 0);
  }
  const titleIdx = rest.indexOf("--title");
  const title = titleIdx >= 0 ? rest[titleIdx + 1] : undefined;
  const markdown = readInput(rest[0]);
  const templateIdx = rest.indexOf("--template");
  const template = templateIdx >= 0 ? rest[templateIdx + 1] : undefined;
  if (templateIdx >= 0) {
    const id = template;
    const { checkDocument } = await import(templatesEntry);
    const problems = checkDocument(markdown, await findTemplate(id));
    if (problems.length) throw new Error(`the document does not follow the "${id}" template. Fix it and run again:\n- ${problems.join("\n- ")}`);
  }
  const filePath = rest[0] === "-" ? undefined : resolve(rest[0]);
  await ensureServer();
  const res = await fetch(`${base}/api/docs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ markdown, title, filePath, template, repoPath: gitRoot() }),
  });
  if (!res.ok) throw new Error(`server rejected document: ${res.status} ${await res.text()}`);
  const doc = await res.json();
  const url = `${base}/#/doc/${doc.id}`;
  if (!rest.includes("--no-browser")) openBrowser(url);
  console.log(`Opened in deep-read: ${url}`);
}

main(process.argv.slice(2)).catch((err) => {
  console.error(`deep-read: ${err.message}`);
  process.exit(1);
});
