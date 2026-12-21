import { memo, useMemo, type MouseEvent } from "react";
import type { Tokens } from "marked";
import { t } from "../../I18n";
import type { Block } from "../../lib/blocks";
import { toHtml } from "../../lib/exporters";
import DrawioDiagram from "../drawio_diagram/page";
import MermaidDiagram from "../mermaid_diagram/page";
import { BlockWrapper, SectionToggle } from "./styledComponents";

type Props = {
  block: Block;
  active?: boolean;
  /** Set on headings that own a section, renders a collapse toggle. */
  collapsible?: boolean;
  collapsed?: boolean;
  /** Called with the heading's raw markdown, which is the section's collapse key. */
  onToggle?: (key: string) => void;
};

/** External links (citations, references) open in a new tab so the reader keeps its place. */
function openExternal(e: MouseEvent<HTMLDivElement>) {
  const link = e.target instanceof Element ? e.target.closest("a") : null;
  const href = link?.getAttribute("href") ?? "";
  if (!/^https?:\/\//i.test(href)) return;
  e.preventDefault();
  window.open(href, "_blank", "noopener,noreferrer");
}

function BlockBody({ block }: { block: Block }) {
  const code = block.token.type === "code" ? (block.token as Tokens.Code) : null;
  const diagram = code?.lang === "mermaid" || code?.lang === "drawio" ? code.lang : "";
  const html = useMemo(() => (diagram ? "" : toHtml(block.raw)), [block.raw, diagram]);
  if (code && diagram === "mermaid") return <MermaidDiagram code={code.text} />;
  if (code && diagram === "drawio") return <DrawioDiagram xml={code.text} />;
  return <div onClick={openExternal} dangerouslySetInnerHTML={{ __html: html }} />;
}

function MarkdownBlock({ block, active, collapsible, collapsed = false, onToggle }: Props) {
  const heading = collapsible && block.token.type === "heading" ? (block.token as Tokens.Heading) : null;
  return (
    <BlockWrapper data-block-index={block.index} $active={active} $collapsible={!!heading}>
      {heading && (
        <SectionToggle
          type="button"
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? t.outline.expand : t.outline.collapse}: ${heading.text}`}
          onClick={() => onToggle?.(block.raw)}
        >
          {collapsed ? "▸" : "▾"}
        </SectionToggle>
      )}
      <BlockBody block={block} />
    </BlockWrapper>
  );
}

export default memo(MarkdownBlock);
