import { t } from "../../I18n";
import { Toolbar, ToolButton } from "./styledComponents";

type Props = { top: number; left: number; onAsk: () => void; onSimplify: () => void };

export default function SelectionToolbar({ top, left, onAsk, onSimplify }: Props) {
  return (
    <Toolbar role="toolbar" $top={top} $left={left} onMouseDown={(e) => e.preventDefault()}>
      <ToolButton onClick={onAsk}>{t.selection.ask}</ToolButton>
      <ToolButton onClick={onSimplify}>{t.selection.simplify}</ToolButton>
    </Toolbar>
  );
}
