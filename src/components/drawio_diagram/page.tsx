import { useMemo } from "react";
import { t } from "../../I18n";
import { drawioViewerUrl } from "../../lib/drawio";
import DiagramViewer from "../diagram_viewer/page";
import { Frame, FullFrame } from "./styledComponents";

type Props = { xml: string };

export default function DrawioDiagram({ xml }: Props) {
  const src = useMemo(() => drawioViewerUrl(xml), [xml]);
  return (
    // The diagrams.net viewer has its own zoom toolbar, and pointer events inside an iframe never reach our pan handlers.
    <DiagramViewer zoomable={false} expanded={<FullFrame title={t.diagram.drawioTitle} src={src} sandbox="allow-scripts allow-same-origin" />}>
      <Frame title={t.diagram.drawioTitle} src={src} sandbox="allow-scripts allow-same-origin" />
    </DiagramViewer>
  );
}
