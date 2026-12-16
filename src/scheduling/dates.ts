// Local calendar dates as YYYY-MM-DD strings (issue #44). Arithmetic runs in UTC on the date alone,
// so a 23 or 25 hour day never shifts a result.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parse(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match) {
    const [, y, m, d] = match.map(Number);
    const ms = Date.UTC(y, m - 1, d);
    if (new Date(ms).toISOString().startsWith(date)) return ms;
  }
  throw new Error(`Not a calendar date: ${date}`);
}

const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  return format(parse(date) + days * MS_PER_DAY);
}

/** Calendar days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parse(to) - parse(from)) / MS_PER_DAY);
}

/** The device's calendar date. Only the store and the UI edge call this with `new Date()`. */
export function toLocalDate(instant: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}
