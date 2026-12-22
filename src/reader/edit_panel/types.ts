/** What an edit changes: the selected block, its whole section, or every place the instruction touches. */
export type EditScope = "block" | "section" | "document";

/** Where the reader's selection lands in the document, as block indexes. A null heading means no section applies. */
export type EditAnchor = {
  /** Changes when the reader opens the panel on another selection, not when the same passage moves. */
  id?: number;
  blockIndex: number;
  headingIndex: number | null;
  /** Last block of that section. */
  sectionEnd?: number;
  /** Name of the section the panel is labelled with, such as "§9 API design". */
  section?: string;
};

/** Where the open panel sits. `pending` is the single frame before the passage has been measured. */
export type PanelPlace = {
  mode: "pending" | "anchored" | "fallback";
  /** The passage's top, from the top of the scrolling page. */
  top: number;
  /** Tallest the anchored panel may be, 0 for no limit. */
  maxHeight: number;
  /** Set when the passage has scrolled out of view. */
  lost: "top" | "bottom" | null;
  backToPassage: () => void;
};
