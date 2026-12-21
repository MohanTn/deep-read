import { ICON_PATHS, type IconName } from "./paths";
import { Svg } from "./styledComponents";

type Props = { name: IconName; size?: number };

/** Decorative icon, hidden from screen readers. The control next to it carries the accessible name. */
export default function Icon({ name, size = 16 }: Props) {
  return (
    <Svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-icon={name} $size={size}>
      {ICON_PATHS[name]}
    </Svg>
  );
}
