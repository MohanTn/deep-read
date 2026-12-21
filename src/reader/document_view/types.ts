export type SelectionInfo = {
  text: string;
  /** First and last top-level block index the selection touches. */
  start: number;
  end: number;
  /** Page coordinates for the floating toolbar. */
  top: number;
  left: number;
};

export type PopupRequest = { mode: "ask" | "simplify"; selection: SelectionInfo };
