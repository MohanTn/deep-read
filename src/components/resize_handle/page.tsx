import Icon from "../icon/page";
import { Grip, Handle, ToggleButton } from "./styledComponents";
import { useResizeHandle } from "./useResizeHandle";

type Props = {
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  collapsed: boolean;
  resizeLabel: string;
  /** Label for the collapse button, already matching the current state (hide or show). */
  toggleLabel: string;
  onResize: (width: number) => void;
  onToggle: () => void;
};

/** Panel border: drag or use arrow keys to resize, click the chevron (or press Enter) to collapse. */
export default function ResizeHandle({ side, width, min, max, collapsed, resizeLabel, toggleLabel, onResize, onToggle }: Props) {
  const handle = useResizeHandle({ side, width, min, max, onResize, onToggle });
  // The chevron points the way the panel will move.
  const pointsLeft = (side === "left") !== collapsed;

  return (
    <Handle>
      {!collapsed && (
        <Grip
          role="separator"
          aria-orientation="vertical"
          aria-label={resizeLabel}
          aria-valuenow={width}
          aria-valuemin={min}
          aria-valuemax={max}
          tabIndex={0}
          data-dragging={handle.dragging}
          {...handle.grip}
        />
      )}
      <ToggleButton
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-expanded={!collapsed}
        $edge={collapsed ? side : null}
        onClick={onToggle}
      >
        <Icon name={pointsLeft ? "chevronLeft" : "chevronRight"} size={14} />
      </ToggleButton>
    </Handle>
  );
}
