import { t } from "../I18n";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

/** "3 days ago", or "just now" for anything under a minute. Empty when the time cannot be read. */
export function relativeTime(iso: string, now = new Date()): string {
  const seconds = (now.getTime() - new Date(iso).getTime()) / 1000;
  if (Number.isNaN(seconds)) return "";
  const unit = UNITS.find(([, size]) => seconds >= size);
  if (!unit) return t.status.justNow;
  return new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(-Math.floor(seconds / unit[1]), unit[0]);
}
