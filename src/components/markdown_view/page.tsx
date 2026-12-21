import { useMemo } from "react";
import { splitBlocks } from "../../lib/blocks";
import MarkdownBlock from "../markdown_block/page";

type Props = { markdown: string };

/** Read-only markdown renderer with diagram support, used for answers and previews. */
export default function MarkdownView({ markdown }: Props) {
  const blocks = useMemo(() => splitBlocks(markdown), [markdown]);
  return (
    <div>
      {blocks.map((b) => (
        <MarkdownBlock key={`${b.index}:${b.raw.length}`} block={b} />
      ))}
    </div>
  );
}
