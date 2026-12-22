/** The open selection chat, as the document view describes it to the chat panel. */
export type SelectionChat = {
  /** Changes for every new Ask, so the selection thread starts fresh. */
  key: string;
  /** Short tab label, such as "§1 · The root cause is…". */
  tabLabel: string;
  /** Bold part of the scope line, such as "selection in §1 Problem statement". */
  scopeLabel: string;
  /** Markdown of the blocks the selection touches. */
  passage: string;
  /** The selected text itself. */
  text: string;
  /** Start by asking for a simpler explanation. */
  simplify: boolean;
};

export type ChatTab = "document" | "selection";

export type ChatZoom = {
  scale: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
};
