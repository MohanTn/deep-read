---
name: deep-read
description: Open a long explanation in the Deep Read browser reader instead of dumping it in the terminal. Use when the user asks to learn, understand, or be taught a large topic, asks for a "deep read", or says they want to read an explanation in the browser.
---

# Deep Read

The user reads long explanations in a local browser app where they can select any sentence, ask about it, and merge the answer back into the document. Do not print the full explanation in the terminal.

1. Write a well structured markdown explanation of the topic: a one paragraph overview first, then `##` sections with short paragraphs (3 to 5 sentences). Add a ` ```mermaid ` block where a diagram clarifies. draw.io XML goes in a ` ```drawio ` block.
2. Save it to a temp file, for example `$TMPDIR/deep-read-<slug>.md`.
3. Run `deep-read open <file> --title "<Title>"`. If `deep-read` is not on PATH, run `node <deep-read repo folder>/bin/deep-read.mjs open <file> --title "<Title>"`.
4. Reply with one line: the URL the command printed, plus a two sentence summary of what the document covers.
