import { Lexer, marked, type Token, type Tokens } from "marked";
import DOMPurify from "dompurify";

const JIRA_CODE_LANGS = new Set([
  "bash", "c", "cpp", "csharp", "css", "go", "html", "java", "javascript", "json", "kotlin",
  "python", "ruby", "rust", "scala", "sql", "swift", "typescript", "xml", "yaml",
]);

const children = (t: Token): Token[] => ("tokens" in t && Array.isArray(t.tokens) ? t.tokens : []);

function inline(tokens: Token[], jira: boolean): string {
  return tokens
    .map((t) => {
      switch (t.type) {
        case "strong":
          return jira ? `*${inline(children(t), jira)}*` : inline(children(t), jira);
        case "em":
          return jira ? `_${inline(children(t), jira)}_` : inline(children(t), jira);
        case "del":
          return jira ? `-${inline(children(t), jira)}-` : inline(children(t), jira);
        case "codespan":
          return jira ? `{{${t.text}}}` : t.text;
        case "link":
          return jira ? `[${inline(children(t), jira)}|${t.href}]` : `${inline(children(t), jira)} (${t.href})`;
        case "image":
          return jira ? `!${t.href}!` : t.text;
        case "br":
          return "\n";
        case "text":
          return children(t).length ? inline(children(t), jira) : t.text;
        case "escape":
          return t.text;
        default:
          return "raw" in t ? t.raw : "";
      }
    })
    .join("");
}

function list(t: Tokens.List, depth: number, jira: boolean): string {
  const bullet = jira ? (t.ordered ? "#" : "*").repeat(depth) : "  ".repeat(depth - 1);
  return t.items
    .map((item, i) => {
      const marker = jira ? `${bullet} ` : `${bullet}${t.ordered ? `${i + 1}.` : "-"} `;
      const parts = item.tokens.map((c) =>
        c.type === "list" ? "\n" + list(c as Tokens.List, depth + 1, jira) : inline(children(c).length ? children(c) : [c], jira),
      );
      return marker + parts.join("").trim();
    })
    .join("\n");
}

function block(t: Token, jira: boolean): string {
  switch (t.type) {
    case "heading":
      return jira ? `h${t.depth}. ${inline(children(t), jira)}` : inline(children(t), jira);
    case "paragraph":
      return inline(children(t), jira);
    case "code": {
      if (!jira) return t.text;
      const lang = JIRA_CODE_LANGS.has(t.lang ?? "") ? `:${t.lang}` : "";
      return `{code${lang}}\n${t.text}\n{code}`;
    }
    case "blockquote": {
      const body = children(t).map((c) => block(c, jira)).join("\n\n");
      return jira ? `{quote}\n${body}\n{quote}` : body.split("\n").map((l) => `> ${l}`).join("\n");
    }
    case "list":
      return list(t as Tokens.List, 1, jira);
    case "table": {
      const table = t as Tokens.Table;
      const cell = (c: Tokens.TableCell) => inline(c.tokens, jira);
      if (!jira) return [table.header, ...table.rows].map((r) => r.map(cell).join("\t")).join("\n");
      const head = `||${table.header.map(cell).join("||")}||`;
      return [head, ...table.rows.map((r) => `|${r.map(cell).join("|")}|`)].join("\n");
    }
    case "hr":
      return jira ? "----" : "";
    case "html":
      return t.text;
    case "space":
      return "";
    default:
      return "raw" in t ? t.raw.trim() : "";
  }
}

function convert(markdown: string, jira: boolean): string {
  return (
    Lexer.lex(markdown)
      .map((t) => block(t, jira))
      .filter((s) => s !== "")
      .join("\n\n") + "\n"
  );
}

export const toPlainText = (markdown: string) => convert(markdown, false);

/** Jira / Confluence wiki markup, for Jira Server text fields and the Confluence wiki markup dialog. */
export const toJiraWiki = (markdown: string) => convert(markdown, true);

export function toHtml(markdown: string): string {
  return DOMPurify.sanitize(marked.parse(markdown, { async: false, gfm: true }));
}
