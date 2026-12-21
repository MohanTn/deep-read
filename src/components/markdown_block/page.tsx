import { memo, useMemo } from "react";
import type { Tokens } from "marked";
import type { Block } from "../../lib/blocks";
import { toHtml } from "../../lib/exporters";
import DrawioDiagram from "../drawio_diagram/page";
import MermaidDiagram from "../mermaid_diagram/page";
import { BlockWrapper } from "./styledComponents";

type Props = { block: Block; active?: boolean };

function BlockBody({ block }: { block: Block }) {
  const code = block.token.type === "code" ? (block.token as Tokens.Code) : null;
  const diagram = code?.lang === "mermaid" || code?.lang === "drawio" ? code.lang : "";
  const html = useMemo(() => (diagram ? "" : toHtml(block.raw)), [block.raw, diagram]);
  if (code && diagram === "mermaid") return <MermaidDiagram code={code.text} />;
  if (code && diagram === "drawio") return <DrawioDiagram xml={code.text} />;
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function MarkdownBlock({ block, active }: Props) {
  return (
    <BlockWrapper data-block-index={block.index} $active={active}>
      <BlockBody block={block} />
    </BlockWrapper>
  );
}

export default memo(MarkdownBlock);
