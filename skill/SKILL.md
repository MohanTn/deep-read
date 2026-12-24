---
name: deep-read
description: Write a long document from a predefined template (explainer, system design, technical PRD with data schema and REST API, multi-repo PRD, or manual) and open it in the Deep Read browser reader instead of dumping it in the terminal. Use when the user asks to learn or be taught a large topic, asks for a "deep read", a system or architecture design, a PRD, a PRD across repos such as a service API and the client that consumes it, an API or schema design, a manual, guide or runbook, or wants to read a long explanation in the browser.
---

# Deep Read

The user reads long documents in a local browser app where they can select any sentence, ask about it, and merge the answer back into the document. Every document comes from a predefined template, so documents of the same type look identical apart from their content. Do not print the document in the terminal.

If `deep-read` is not on PATH, use `node <deep-read repo folder>/bin/deep-read.mjs` in its place below.

## 1. Pick the template

| Template id | Use for |
|---|---|
| `explainer` | General knowledge, concepts, "how does X work", learning a topic. The default when nothing else fits. |
| `system-design` | Architecture of a new system or a major change: components, main flow, incremental tickets, limits and failure modes. |
| `prd` | A feature to build: full algorithm, shared contract, then incremental tickets with entity and endpoint diffs and acceptance criteria. |
| `prd-multi-repo` | A feature that spans repos, such as a new API in a service repo and the client repo that consumes it: one shared contract, then tickets that each change one repo, in release order. |
| `manual` | User manual, how-to guide, runbook or onboarding guide: prerequisites, numbered procedures, troubleshooting. |

Run `deep-read templates` to see the current list, the user may have added more.

## 2. Fill it in

Run `deep-read template <id>` and use its output as the skeleton. Follow it exactly:

- Keep the title line, the header table and the summary quote, and replace every `{{placeholder}}` with real content.
- Keep every `##` heading with the same number and wording, in the same order. Do not add, rename, merge or drop `##` sections. Put extra detail in `###` subsections inside the closest section.
- Keep every table with its exact columns and add as many rows as the content needs. Keep every diagram and its diagram type (` ```mermaid ` blocks), and replace its labels with real ones. draw.io XML goes in a ` ```drawio ` block.
- Follow each `<!-- guidance -->` comment, then delete it.
- If a section does not apply, keep its heading and write one line saying why.
- State each fact once, in the section it belongs to. No introductions, transitions or recaps.
- Prefer a diagram, pseudo code, a diff or a table over prose. Where prose is needed, write at most 2 short sentences in a row.
- Write conditions as short acceptance criteria, `condition: result`, not as full sentences.
- When an entity or endpoint changes, show it as a diff: `+` for each added property, `-` for each removed one, in the entity and in every request or response that exposes it.
- In `prd`, `prd-multi-repo` and `system-design`, check that the tickets add up to the full algorithm or system in section 1, with no step missing or extra.

### Multi-repo PRDs

Before filling in `prd-multi-repo`, ground it in the real code of every repo:

1. Find each repo. Use the paths the user gave, otherwise look for the named repo next to the current one. Ask if one cannot be found, never guess its code.
2. Decide the roles. The repo that serves the API is the provider, every repo that calls it is a consumer.
3. In the provider, read the closest existing endpoint, its entities, its error shape, and the contract file if there is one (such as an OpenAPI spec).
4. In each consumer, read its API client, where its types come from, and the screen or job that will call the new endpoint.
5. Take the test command of each repo from its own config or README.
6. Where a consumer's current types or calls disagree with the provider, record it in "Decisions and open questions".

## 3. Open it (new documents)

1. Save it to a temp file, for example `$TMPDIR/deep-read-<slug>.md`.
2. Run `deep-read open <file> --title "<Title>" --template <id>`. The command checks the document against the template first. If it lists problems, fix each one in the file and run it again.
3. Reply with one line: the URL the command printed, the template used, and a two sentence summary of what the document covers.

## 4. Change an existing document

When the user asks for a small change, a rewrite of one section, or a rename in a document that already exists, edit the existing file in place. Never regenerate the whole document and never write it out again from scratch, unless the user explicitly asks for a full rewrite.

1. Find the file. Use the path from the earlier `deep-read open` step, or ask which document if it is unclear.
2. Read only the part you need, then change it with a targeted replacement (the Edit tool, an exact old text and new text). One replacement per place, and each old text must match exactly once.
3. Leave every other line byte for byte as it was. Keep the template headings, table columns and diagrams as they are unless the user asked to change them.
4. If the change makes another section out of date, tell the user which one. Do not edit it unasked.
5. Run `deep-read open <file> --title "<Title>" --template <id>` again so the browser shows the new text. Fix any problems it lists, then reply with one line: the URL and what changed. If it lists missing or extra sections because the document was written with an older template, do not restructure it, run the command again without `--template`.

In the browser, readers select text and use Edit. That path splices the change in on the server, so no text outside the target can move.
