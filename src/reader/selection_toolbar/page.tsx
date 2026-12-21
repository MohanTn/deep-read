import { t } from "../../I18n";
import { Toolbar, ToolButton } from "./styledComponents";

type Props = {
  top: number;
  left: number;
  onAsk: () => void;
  onSimplify: () => void;
  /** Deep research limited to the selected passage. */
  onFactCheck?: () => void;
  /** Opens the edit panel for the selected block. */
  onEdit?: () => void;
};

export default function SelectionToolbar({ top, left, onAsk, onSimplify, onFactCheck, onEdit }: Props) {
  return (
    <Toolbar role="toolbar" $top={top} $left={left} onMouseDown={(e) => e.preventDefault()}>
      <ToolButton onClick={onAsk}>{t.selection.ask}</ToolButton>
      <ToolButton onClick={onSimplify}>{t.selection.simplify}</ToolButton>
      {onEdit && <ToolButton onClick={onEdit}>{t.selection.edit}</ToolButton>}
      {onFactCheck && <ToolButton onClick={onFactCheck}>{t.selection.factCheck}</ToolButton>}
    </Toolbar>
  );
}
