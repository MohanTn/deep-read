export type SelectionInfo = {
  text: string;
  /** First and last top-level block index the selection touches. */
  start: number;
  end: number;
  /** Start of the selection's first line, in the scrolling page column, where the floating toolbar sits. */
  top: number;
  left: number;
};
