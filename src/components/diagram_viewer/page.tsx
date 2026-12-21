import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "../../I18n";
import {
  Backdrop, Canvas, Dialog, ExpandButton, Fill, Hint, PanStage, Spacer, Stage, ToolButton, Toolbar, Wrapper, ZoomLevel,
} from "./styledComponents";
import { useDiagramViewer } from "./useDiagramViewer";

type Props = {
  /** The diagram as shown inline in the document. */
  children: ReactNode;
  /** The diagram as shown in the popup, sized to fill it. The expand button is hidden while this is empty. */
  expanded: ReactNode;
  /** Off for content that zooms itself (the draw.io viewer iframe), which hides our zoom controls. */
  zoomable?: boolean;
};

export default function DiagramViewer({ children, expanded, zoomable = true }: Props) {
  const viewer = useDiagramViewer();
  const { scale, x, y } = viewer.view;

  return (
    <Wrapper>
      {children}
      {expanded && (
        <ExpandButton type="button" aria-label={t.diagram.expandLabel} onClick={viewer.show}>
          {t.diagram.expand}
        </ExpandButton>
      )}
      {viewer.open &&
        createPortal(
          <Backdrop onClick={(e) => e.target === e.currentTarget && viewer.close()}>
            <Dialog role="dialog" aria-modal="true" aria-label={t.diagram.viewerTitle}>
              <Toolbar>
                {zoomable && (
                  <>
                    <ToolButton type="button" aria-label={t.diagram.zoomOut} onClick={viewer.zoomOut}>
                      −
                    </ToolButton>
                    <ZoomLevel aria-live="polite">{Math.round(scale * 100)}%</ZoomLevel>
                    <ToolButton type="button" aria-label={t.diagram.zoomIn} onClick={viewer.zoomIn}>
                      +
                    </ToolButton>
                    <ToolButton type="button" onClick={viewer.reset}>
                      {t.diagram.reset}
                    </ToolButton>
                    <Hint>{t.diagram.dragHint}</Hint>
                  </>
                )}
                <Spacer />
                <ToolButton type="button" autoFocus onClick={viewer.close}>
                  {t.diagram.close}
                </ToolButton>
              </Toolbar>
              {zoomable ? (
                <PanStage ref={viewer.stageRef} {...viewer.pointer}>
                  <Canvas $scale={scale} $x={x} $y={y}>
                    {expanded}
                  </Canvas>
                </PanStage>
              ) : (
                <Stage>
                  <Fill>{expanded}</Fill>
                </Stage>
              )}
            </Dialog>
          </Backdrop>,
          document.body,
        )}
    </Wrapper>
  );
}
