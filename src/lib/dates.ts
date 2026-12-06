/** Local calendar date as "YYYY-MM-DD". */
export function toDateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * A moment at a given local wall-clock time, `daysAgo` days before `now`, for a
 * viewer whose UTC offset is `tzOffsetMinutes` (as from `Date#getTimezoneOffset`,
 * so UTC-7 is 420). Lets the server build "today at 12:30" in the viewer's time zone.
 */
export function localTime(now: Date, tzOffsetMinutes: number, daysAgo: number, hour: number, minute = 0): Date {
  const local = new Date(now.getTime() - tzOffsetMinutes * 60_000);
  const utcMs = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysAgo, hour, minute);
  return new Date(utcMs + tzOffsetMinutes * 60_000);
}

/** Minutes since local midnight for a viewer with the given UTC offset. */
export function minutesSinceLocalMidnight(now: Date, tzOffsetMinutes: number): number {
  const local = new Date(now.getTime() - tzOffsetMinutes * 60_000);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** UTC offset (in `getTimezoneOffset` convention) of an IANA time zone at a given moment. */
export function tzOffsetFor(timeZone: string, at: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((at.getTime() - asUtc) / 60_000);
}
