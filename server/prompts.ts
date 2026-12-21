export type AskMode = "ask" | "simplify" | "merge" | "start";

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
