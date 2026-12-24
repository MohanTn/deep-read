# Deep Read

A local reader for long LLM explanations. Select any text, ask about it or simplify it in a side popup, then merge the answer back into the document or insert it as a note. The document grows into the draft you want, without scrolling away from where you were reading.

The answers come from your own agent CLI (`claude`, `pi` or `copilot`) running in non-interactive mode, so the app needs no API key of its own.

## Setup

```bash
cd deep-read
npm install
npm run build        # builds the UI into dist/
npm link             # optional, puts `deep-read` on PATH
```

Requires Node 23.6+ (the server runs TypeScript directly).

## Use it from Claude Code, pi or Copilot CLI

Install the skill so the agent opens explanations in the reader:

```bash
mkdir -p ~/.claude/skills/deep-read && cp skill/SKILL.md ~/.claude/skills/deep-read/   # Claude Code
mkdir -p ~/.pi/agent/skills/deep-read && cp skill/SKILL.md ~/.pi/agent/skills/deep-read/  # pi
```

For Copilot CLI, paste the skill's steps into your custom instructions. Then ask the agent something like "deep read: how does Raft consensus work". Or call it yourself:

```bash
deep-read open notes.md --title "Raft"   # starts the server if needed, opens the browser
cat answer.md | deep-read open -          # read from stdin
deep-read serve                           # run the server in the foreground
deep-read stop
```

You can also start a topic from the home page at http://127.0.0.1:4777.

## Document templates

Every generated document follows a predefined template from `templates/`, so documents of the same type share one title block, header table, numbered sections, tables and diagrams. Only the content differs.

| Template | Sections |
|---|---|
| `explainer` | Why it matters, key concepts, how it works (flowchart), worked example, trade-offs, pitfalls, takeaways, further reading |
| `system-design` | Full system (architecture diagram and main flow), components, shared contract, ticket plan, tickets, limits and failures, decisions |
| `prd` | Full algorithm (diagram and pseudo code), shared contract, ticket plan, tickets (entity, endpoint and logic diffs with acceptance criteria), decisions |
| `prd-multi-repo` | Full algorithm across repos, repositories and release order, shared contract, ticket plan with one repo per ticket, tickets (provider and consumer), decisions |
| `manual` | Overview, prerequisites, quick start, procedures, configuration reference, troubleshooting, FAQ, glossary |

```bash
deep-read templates                              # list templates
deep-read template prd > draft.md                # print a skeleton to fill in
deep-read open draft.md --template prd           # refuses to open until the document matches the template
```

`open --template` reports missing, extra or reordered `##` sections, unfilled `{{placeholders}}` and leftover `<!-- guidance -->` comments. On the home page, pick the template next to the topic box. To add your own type or change the house style, add or edit a markdown file in `templates/` with `name` and `description` front matter. The server reads the folder on every request, and the skill picks the change up through `deep-read templates`.

| Env var | Default | Purpose |
|---|---|---|
| `DEEPREAD_AGENT` | `claude` | `claude`, `pi` or `copilot` |
| `DEEPREAD_MODEL` | agent default | Passed as `--model` |
| `DEEPREAD_PORT` | `4777` | Server port |
| `DEEPREAD_HOME` | `~/.deep-read` | Documents (with version history), `metadata.json` (document statuses), `chats/` (chat sessions, one folder per document), `runs/`, `worktrees/`, `repos.json` (allowed commands per repo) and `server.log` |
| `DEEPREAD_DOCUMENT_STATUS` | on | `off` hides document status and its `/api/v1` endpoints |
| `DEEPREAD_STATUS_HEADER_SYNC` | on | `off` stops status changes from rewriting the `Status` row in documents |
| `DEEPREAD_RUNS` | on | `off` hides the **Implement** button and its `/api/v1` endpoints |

## Reading flow

1. **Select text.** An *Ask* or *Simplify* toolbar appears. The passage under discussion stays highlighted.
2. **Chat.** Every Ask or Simplify starts a chat in the chat column. Answers stream in with markdown and mermaid rendered. Ask as many follow-ups as you like. Esc stops a running answer.
3. **Merge into document.** The agent rewrites just that passage to include what you learned. Review the preview, then accept or discard. **Insert as note** adds the Q&A as a quote block after the passage instead. If the passage was edited in the meantime, nothing is written.
4. **Sessions.** **New chat** starts a chat about the whole document. **Sessions** lists every chat of the document, to reopen or delete. Chats are saved after each answer, and the latest one opens with the document. A question still being answered during a refresh is lost.
5. **Undo** steps back through every saved version. **Edit source** edits the raw markdown.

## Implement an approved PRD

A `prd` or `prd-multi-repo` document with status **Approved** gets an **Implement** button. It starts Claude Code (2.1.259 or later, `DEEPREAD_AGENT=claude` only) on the PRD, unattended.

1. **Confirm.** Pick a ticket or the whole PRD, check the repo path (filled from the folder `deep-read open` ran in), and list the commands the agent may run, such as `npm ci` and `npm test`. File edits and these commands are allowed, everything else that needs permission is denied.
2. **Watch.** The **Run** button shows each step and can stop the run. Closing the tab does not end it, `deep-read stop` does.
3. **Review.** The changes stay uncommitted in a git worktree under `DEEPREAD_HOME/worktrees`, on the branch `deep-read/<document id>`. Your own checkout is never touched. The next ticket continues in the same worktree.
4. **Reply** to answer a question or ask for a change, or copy the command to continue the session in a terminal.

A listed command runs code the agent just wrote, with your user's full access.

## Control panel

The left panel shows the agent and model in use (`DEEPREAD_AGENT`, `DEEPREAD_MODEL`), recent documents, and a dark/light switch (dark by default, remembered per browser). With a document open it also shows:

- **File.** The markdown file the document came from (`deep-read open <file>`) or was last saved to, plus where Deep Read stores it. **Save as** writes the current markdown to any path you type, such as `~/notes/raft.md`. It asks before overwriting and only works from the machine running the server.
- **Deep research.** The agent searches the web, fact-checks every claim, and returns a corrected document with `[n]` citations and a `## References` list. You review the corrections and preview, then accept or discard. Undo works afterwards. It works with every agent: `claude` gets only `WebSearch` and `WebFetch`, `copilot` gets `web_fetch`, and `pi` runs with its own configured tools, so it needs a web search extension.
- **Fact-check a passage.** Select text and pick **Fact-check** to research only that passage. It is faster and cheaper than a whole-document run, and new sources are appended to the existing References.
- **Claim verdicts.** Each research run marks the claims it checked: green is supported, red was corrected, yellow is unresolved. Click a marked sentence to see the source and the quote behind it. Turn the marks off with **Highlight verdicts** in the control panel.
- **Citation previews.** Hover over any `[n]` citation to see the source title, site and quoted evidence.
- **Outline.** A mini map of the headings that highlights the current section. Click to jump, use the arrows to fold sections, or **Collapse all** / **Expand all**. Headings in the document have the same fold arrows.

## Diagrams

- Mermaid: ` ```mermaid ` fences, rendered locally.
- draw.io: ` ```drawio ` fences containing `<mxfile>` XML, shown in the hosted diagrams.net viewer (needs internet).
- **Expand** on any diagram opens a full-screen view. For mermaid, scroll to zoom and drag to pan. draw.io uses the viewer's own zoom controls.

## Export

| Format | How |
|---|---|
| Markdown | Downloads `.md` |
| Plain text | Downloads `.txt` |
| PDF | Opens the print dialog with the app chrome hidden. Choose "Save as PDF". |
| Confluence / Jira Cloud | Copies rich HTML. Paste straight into the editor. |
| Jira / Confluence wiki markup | Copies `h1.`, `{code}`, `||table||` markup for Jira Server fields or Confluence's "Insert markup" dialog |

Mermaid and draw.io blocks export as code blocks, since Confluence and Jira need their own diagram macros.

## Development

```bash
npm run dev:server   # API on :4777
npm run dev          # Vite UI with /api proxied
npm test             # vitest
npm run typecheck
```

Layout: `server/` holds the HTTP API, doc store, agent runner, prompts and template checker. `templates/` holds the document templates. `bin/` holds the CLI. `src/reader/` holds the document view, selection toolbar, ask popup and export menu. `src/components/` holds the markdown, mermaid and draw.io renderers. `src/lib/` holds block splitting and the exporters.
