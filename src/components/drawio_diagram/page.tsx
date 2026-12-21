import { useMemo } from "react";
import { t } from "../../I18n";
import { drawioViewerUrl } from "../../lib/drawio";
import { Frame } from "./styledComponents";

type Props = { xml: string };

export default function DrawioDiagram({ xml }: Props) {
  const src = useMemo(() => drawioViewerUrl(xml), [xml]);
  return <Frame title={t.diagram.drawioTitle} src={src} sandbox="allow-scripts allow-same-origin" />;
}
