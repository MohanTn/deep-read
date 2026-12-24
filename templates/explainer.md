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

> **In short.** {{1 to 2 plain sentences: what it is and why it matters.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Why it matters

<!-- The problem this solves or the question it answers, and what goes wrong without it. At most 3 bullets. -->

## 2. Key concepts

<!-- Every term the reader needs before section 3. Keep the table and its columns, 3 to 8 rows. -->

| Term | Meaning | Example |
|---|---|---|
| {{Term}} | {{Definition in under 12 words}} | {{Concrete example}} |

## 3. How it works

<!-- Keep the flowchart and replace its labels. It shows the main process from start to end. Then one ### subsection per step, named after the step, with at most 2 sentences on what the diagram cannot show. When the topic is an algorithm or protocol, add pseudo code after the flowchart. -->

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

<!-- One concrete, realistic example walked through step by step, with real numbers, commands or code. Show the values changing in a table or code block instead of describing them. -->

## 5. Trade-offs and alternatives

<!-- Keep the table and its columns. Compare with 2 to 4 alternatives. -->

| Approach | Strengths | Weaknesses | Use when |
|---|---|---|---|
| {{This topic}} | {{Strengths}} | {{Weaknesses}} | {{Situation}} |

## 6. Common pitfalls

<!-- A bullet list of 3 to 6 mistakes, one line each: "**mistake**: how to avoid it". -->

## 7. Key takeaways

<!-- 3 to 5 rules the reader can act on, one line each. Do not repeat sentences from earlier sections. -->

## 8. Further reading

<!-- 2 to 5 links to authoritative sources (official docs, standards, papers), one bullet each with a one line note. -->
