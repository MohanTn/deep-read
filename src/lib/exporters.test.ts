import { toHtml, toJiraWiki, toPlainText } from "./exporters";

const md = `## Intro

Some **bold**, *em*, \`code\` and a [link](https://x.io).

1. one
2. two
   - nested

> quoted

| A | B |
|---|---|
| 1 | 2 |

\`\`\`python
print(1)
\`\`\`

\`\`\`mermaid
graph TD; A-->B
\`\`\`
`;

describe("toJiraWiki", () => {
  const wiki = toJiraWiki(md);
  it("converts headings, inline marks and links", () => {
    expect(wiki).toContain("h2. Intro");
    expect(wiki).toContain("Some *bold*, _em_, {{code}} and a [link|https://x.io].");
  });
  it("converts nested lists, quotes and tables", () => {
    expect(wiki).toContain("# one\n# two\n** nested");
    expect(wiki).toContain("{quote}\nquoted\n{quote}");
    expect(wiki).toContain("||A||B||\n|1|2|");
  });
  it("keeps known code languages and drops unknown ones", () => {
    expect(wiki).toContain("{code:python}\nprint(1)\n{code}");
    expect(wiki).toContain("{code}\ngraph TD; A-->B\n{code}");
  });
});

describe("toPlainText", () => {
  it("strips markdown syntax", () => {
    const text = toPlainText(md);
    expect(text).toContain("Intro\n\nSome bold, em, code and a link (https://x.io).");
    expect(text).toContain("1. one\n2. two\n  - nested");
    expect(text).not.toContain("**");
  });
});

describe("toHtml", () => {
  it("renders and sanitizes", () => {
    const html = toHtml("Hi <img src=x onerror=alert(1)> **b**");
    expect(html).toContain("<strong>b</strong>");
    expect(html).not.toContain("onerror");
  });
});
