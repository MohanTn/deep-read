import { t } from "../../I18n";
import type { Status } from "../../lib/api";
import { Badge, BadgeDot } from "./styledComponents";

type Props = { status: Status };

export default function StatusBadge({ status }: Props) {
  return (
    <Badge>
      <BadgeDot $status={status} aria-hidden="true" />
      {t.status.labels[status]}
    </Badge>
  );
}
