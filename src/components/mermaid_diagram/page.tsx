import { t } from "../../I18n";
import { useThemeMode } from "../../useThemeMode";
import DiagramViewer from "../diagram_viewer/page";
import { ErrorText, Figure, FullSvg, Source } from "./styledComponents";
import { useMermaidDiagram } from "./useMermaidDiagram";

type Props = { code: string };

export default function MermaidDiagram({ code }: Props) {
  const { mode } = useThemeMode();
  const { svg, error } = useMermaidDiagram(code, mode);
  if (error) {
    return (
      <Figure>
        <ErrorText>
          {t.diagram.mermaidError} {error}
        </ErrorText>
        <Source>{code}</Source>
      </Figure>
    );
  }
  const html = { __html: svg };
  return (
    <DiagramViewer expanded={svg && <FullSvg dangerouslySetInnerHTML={html} />}>
      <Figure role="img" dangerouslySetInnerHTML={html} />
    </DiagramViewer>
  );
}
