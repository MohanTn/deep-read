import { t } from "../../I18n";
import { ErrorText, Figure, Source } from "./styledComponents";
import { useMermaidDiagram } from "./useMermaidDiagram";

type Props = { code: string };

export default function MermaidDiagram({ code }: Props) {
  const { svg, error } = useMermaidDiagram(code);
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
  return <Figure role="img" dangerouslySetInnerHTML={{ __html: svg }} />;
}
