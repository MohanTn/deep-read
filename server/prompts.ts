export type AskMode = "ask" | "simplify" | "merge" | "start" | "research";

export type Turn = { question: string; answer: string };

export type AskRequest = {
  mode: AskMode;
  document?: string;
  passage?: string;
  selection?: string;
  question?: string;
  history?: Turn[];
};

const PREAMBLE = [
  "You are a patient tutor helping a learner read an explanatory document.",
  "Reply in GitHub-flavoured markdown only. Do not use any tools and do not touch files.",
  "When a diagram helps, use a fenced ```mermaid block.",
].join("\n");

const SIMPLIFY_QUESTION =
  "Explain the selected text in simpler words, as if to a smart newcomer. Use a short analogy if it helps.";

/** Deep research prompt. With a passage it checks only that passage, using the document as context. */
function researchPrompt(req: AskRequest): string {
  const scoped = !!req.passage?.trim();
  const target = scoped ? "the passage" : "the document";
  return [
    "You are a meticulous research editor fact-checking an explanatory document before publication.",
    scoped
      ? "Check ONLY the passage inside <passage>. The full document is there for context, do not edit anything outside the passage."
      : "Check the whole document.",
    `Use your web search and web fetch tools extensively. Check every factual claim, number, date, name, version and definition in ${target} against authoritative sources (official docs, standards, papers, reputable references). Prefer primary sources and cross-check important claims with at least two.`,
    "While you research, write one short line about what you are checking before each search, so the reader can follow progress.",
    `Then produce the corrected ${scoped ? "passage" : "document"}:`,
    "- Fix claims that are wrong, outdated or misleading, and add missing facts a careful reader would need. Keep everything that is correct, plus the original structure, headings, tone, diagrams and markdown.",
    "- After each corrected or sourced statement, add an inline citation [[n]](URL), where n is the source's number in <sources> and URL is its exact URL. Keep citations that are already in the text.",
    "- Do NOT write a References section. The app builds it from <sources>.",
    "- Only cite pages you actually opened or saw in search results. Never invent URLs.",
    "Output format, exactly once at the very end of your reply:",
    `<document>\nTHE FULL CORRECTED MARKDOWN ${scoped ? "PASSAGE" : "DOCUMENT"}\n</document>`,
    '<sources>\nA JSON array, one object per cited source: [{"n": 1, "title": "Page title", "url": "https://...", "site": "Publisher or site name"}]\n</sources>',
    [
      "<claims>",
      `A JSON array with one object per factual claim in the corrected ${scoped ? "passage" : "document"}:`,
      '[{"text": "...", "verdict": "supported" | "contradicted" | "unresolved", "url": "https://..." or null, "quote": "...", "note": "..."}]',
      "- text: the claim copied EXACTLY as plain text from the corrected text, a sentence or clause, without markdown symbols or citation markers.",
      "- verdict: supported when sources confirm it, contradicted when the ORIGINAL claim was wrong and you corrected it, unresolved when sources disagree or you found nothing reliable.",
      "- quote: a short verbatim quote from the source that backs the verdict. note: one short sentence explaining it.",
      "</claims>",
    ].join("\n"),
    "<changes>\nA markdown bullet list of every correction you made, one line each, with its citation. Write `- No corrections needed.` if nothing changed.\n</changes>",
  ].join("\n");
}

function formatHistory(history: Turn[] = []): string {
  if (history.length === 0) return "";
  const turns = history.map((t) => `Q: ${t.question}\nA: ${t.answer}`).join("\n\n");
  return `\n<previous_followups>\n${turns}\n</previous_followups>\n`;
}

function context(req: AskRequest): string {
  return [
    `<document>\n${req.document ?? ""}\n</document>`,
    `<passage>\n${req.passage ?? ""}\n</passage>`,
    `<selected_text>\n${req.selection ?? ""}\n</selected_text>`,
  ].join("\n");
}

export function buildPrompt(req: AskRequest): string {
  switch (req.mode) {
    case "start":
      return [
        PREAMBLE,
        "Write a well structured explanation of the topic below.",
        "Use headings, short paragraphs (3 to 5 sentences), and diagrams where they clarify.",
        "Start with a one paragraph overview, then go deeper section by section.",
        `<topic>\n${req.question ?? ""}\n</topic>`,
      ].join("\n\n");
    case "research":
      return [
        researchPrompt(req),
        `<original_document>\n${req.document ?? ""}\n</original_document>`,
        req.passage?.trim() ? `<passage>\n${req.passage}\n</passage>` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    case "ask":
    case "simplify": {
      const question = req.mode === "simplify" ? SIMPLIFY_QUESTION : req.question ?? "";
      return [
        PREAMBLE,
        context(req) + formatHistory(req.history),
        "Answer the learner's question about the selected text. Stay focused and concise, a few short paragraphs at most.",
        `<question>\n${question}\n</question>`,
      ].join("\n\n");
    }
    case "merge":
      return [
        PREAMBLE,
        context(req) + formatHistory(req.history),
        [
          "The learner asked the follow-ups above about the selected text inside the passage.",
          "Rewrite the passage so it naturally includes what the learner needed to understand.",
          "Keep the passage's original tone, heading level and markdown structure. Keep it as short as clarity allows.",
          "Output ONLY the replacement markdown for the passage. No preamble, no commentary, no wrapping code fence.",
        ].join("\n"),
      ].join("\n\n");
  }
}
