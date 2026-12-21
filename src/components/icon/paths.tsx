import type { ReactElement } from "react";

// Outline icons on a 24x24 grid, drawn with the stroke color (lucide style, ISC licensed shapes).
export const ICON_PATHS = {
  bookOpen: [
    <path key="a" d="M12 7v14" />,
    <path key="b" d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />,
  ],
  bot: [
    <path key="a" d="M12 8V4H8" />,
    <rect key="b" width="16" height="12" x="4" y="8" rx="2" />,
    <path key="c" d="M2 14h2" />,
    <path key="d" d="M20 14h2" />,
    <path key="e" d="M15 13v2" />,
    <path key="f" d="M9 13v2" />,
  ],
  folder: [
    <path key="a" d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />,
  ],
  file: [
    <path key="a" d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />,
    <path key="b" d="M14 2v4a2 2 0 0 0 2 2h4" />,
  ],
  fileText: [
    <path key="a" d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />,
    <path key="b" d="M14 2v4a2 2 0 0 0 2 2h4" />,
    <path key="c" d="M10 9H8" />,
    <path key="d" d="M16 13H8" />,
    <path key="e" d="M16 17H8" />,
  ],
  search: [<circle key="a" cx="11" cy="11" r="8" />, <path key="b" d="m21 21-4.3-4.3" />],
  sparkles: [
    <path
      key="a"
      d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"
    />,
  ],
  list: [
    <path key="a" d="M3 6h.01" />,
    <path key="b" d="M3 12h.01" />,
    <path key="c" d="M3 18h.01" />,
    <path key="d" d="M8 6h13" />,
    <path key="e" d="M8 12h13" />,
    <path key="f" d="M8 18h13" />,
  ],
  save: [
    <path key="a" d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />,
    <path key="b" d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />,
    <path key="c" d="M7 3v4a1 1 0 0 0 1 1h7" />,
  ],
  chevronLeft: [<path key="a" d="m15 18-6-6 6-6" />],
  chevronRight: [<path key="a" d="m9 18 6-6-6-6" />],
  minus: [<path key="a" d="M5 12h14" />],
  plus: [<path key="a" d="M5 12h14" />, <path key="b" d="M12 5v14" />],
} satisfies Record<string, ReactElement[]>;

export type IconName = keyof typeof ICON_PATHS;
