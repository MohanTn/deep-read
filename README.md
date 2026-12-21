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

| Env var | Default | Purpose |
|---|---|---|
| `DEEPREAD_AGENT` | `claude` | `claude`, `pi` or `copilot` |
| `DEEPREAD_MODEL` | agent default | Passed as `--model` |
| `DEEPREAD_PORT` | `4777` | Server port |
| `DEEPREAD_HOME` | `~/.deep-read` | Documents (with version history) and `server.log` |

## Reading flow

1. **Select text.** An *Ask* or *Simplify* toolbar appears. The passage under discussion stays highlighted.
2. **Popup.** Answers stream in with markdown and mermaid rendered. Ask as many follow-ups as you like. Esc closes it.
3. **Merge into document.** The agent rewrites just that passage to include what you learned. Review the preview, then accept or discard. **Insert as note** adds the Q&A as a quote block after the passage instead.
4. **Undo** steps back through every saved version. **Edit source** edits the raw markdown.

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

Layout: `server/` holds the HTTP API, doc store, agent runner and prompts. `bin/` holds the CLI. `src/reader/` holds the document view, selection toolbar, ask popup and export menu. `src/components/` holds the markdown, mermaid and draw.io renderers. `src/lib/` holds block splitting and the exporters.
