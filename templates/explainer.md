---
name: Explainer
short: Explainer
description: General knowledge, taught overview first, with a flowchart.
order: 1
---
# {{Topic}}

| Field | Value |
|---|---|
| Document type | Explainer |
| Status | Draft |
| Audience | {{Who this is for and what they already know}} |
| Version | 0.1 |
| Reading time | {{N}} min |
| Last updated | {{YYYY-MM-DD}} |

> **In one paragraph.** {{3 to 5 plain sentences: what it is, why it matters, and how it works at the highest level.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Why it matters

<!-- The problem this solves or the question it answers, and what goes wrong without it. One or two short paragraphs. -->

## 2. Key concepts

<!-- Every term the reader needs before section 3. Keep the table and its columns, 3 to 8 rows. -->

| Term | Meaning | Example |
|---|---|---|
| {{Term}} | {{One sentence definition}} | {{Concrete example}} |

## 3. How it works

<!-- Keep the flowchart and replace its labels. It shows the main process from start to end. Then explain each step in a ### subsection named after the step. -->

```mermaid
flowchart TD
  A[Start] --> B[Step 1]
  B --> C{Decision}
  C -->|Yes| D[Step 2a]
  C -->|No| E[Step 2b]
  D --> F[Result]
  E --> F
```

## 4. Worked example

<!-- One concrete, realistic example walked through step by step, with real numbers, commands or code. -->

## 5. Trade-offs and alternatives

<!-- Keep the table and its columns. Compare with 2 to 4 alternatives. -->

| Approach | Strengths | Weaknesses | Use when |
|---|---|---|---|
| {{This topic}} | {{Strengths}} | {{Weaknesses}} | {{Situation}} |

## 6. Common pitfalls

<!-- A bullet list of 3 to 6 mistakes. Each bullet: the mistake in bold, then how to avoid it. -->

## 7. Key takeaways

<!-- 3 to 5 bullets the reader should remember tomorrow. -->

## 8. Further reading

<!-- 2 to 5 links to authoritative sources (official docs, standards, papers), one bullet each with a one line note. -->
