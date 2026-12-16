/**
 * Calendar helpers. A "day" is a local calendar date written YYYY-MM-DD and a time of day is
 * minutes after local midnight, so daylight-saving changes and travel never shift a plan.
 */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Whole calendar days from a to b, immune to 23- and 25-hour days. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export const weekday = (key: DateKey): number => fromKey(key).getDay();

/** Weeks run Monday to Sunday so the Sunday review closes the week. */
export const weekStart = (key: DateKey): DateKey => addDays(key, -((weekday(key) + 6) % 7));

export const weekDays = (start: DateKey): DateKey[] => Array.from({ length: 7 }, (_, i) => addDays(start, i));

/** Months are written YYYY-MM. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  return toKey(new Date(y, m - 1 + by, 1)).slice(0, 7);
}
/** Whole Monday-to-Sunday weeks covering a month, so it includes a few days from the months around it. */
export function monthGrid(month: string): DateKey[] {
  const start = weekStart(`${month}-01`);
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  return Array.from({ length: daysBetween(start, weekStart(last)) + 7 }, (_, i) => addDays(start, i));
}

export const minutesOfDay = (d: Date): number => d.getHours() * 60 + d.getMinutes();

export function atMinutes(key: DateKey, minutes: number): Date {
  const d = fromKey(key);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

export function formatTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'AM' : 'PM'}`;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatDate(key: DateKey, style: 'long' | 'medium' | 'short' = 'long'): string {
  const d = fromKey(key);
  const month = MONTHS[d.getMonth()];
  if (style === 'short') return `${month.slice(0, 3)} ${d.getDate()}`;
  if (style === 'medium') return `${WEEKDAYS[d.getDay()].slice(0, 3)}, ${month.slice(0, 3)} ${d.getDate()}`;
  return `${WEEKDAYS[d.getDay()]}, ${month} ${d.getDate()}`;
}

export function relativeDay(key: DateKey, today: DateKey): string {
  const diff = daysBetween(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return WEEKDAYS[weekday(key)];
  return formatDate(key, 'medium');
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
