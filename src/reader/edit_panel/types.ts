/** What an edit changes: the selected block, its whole section, or every place the instruction touches. */
export type EditScope = "block" | "section" | "document";

/** Where the reader's selection lands in the document, as block indexes. A null heading means no section applies. */
export type EditAnchor = { blockIndex: number; headingIndex: number | null };
