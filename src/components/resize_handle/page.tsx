import { Grip } from "./styledComponents";
import { useResizeHandle } from "./useResizeHandle";

type Props = {
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  label: string;
  onResize: (width: number) => void;
  /** Enter on the focused handle hides its panel. */
  onToggle: () => void;
};

/** Panel border: drag or use the arrow keys to resize. */
export default function ResizeHandle({ side, width, min, max, label, onResize, onToggle }: Props) {
  const handle = useResizeHandle({ side, width, min, max, onResize, onToggle });
  return (
    <Grip
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      data-dragging={handle.dragging}
      {...handle.grip}
    />
  );
}
