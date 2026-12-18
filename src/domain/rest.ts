import { addDays, atMinutes, formatTime, toKey, weekday, WEEKDAYS, type DateKey } from './dates';
import type { NotificationCategory, RestSettings } from './types';

/**
 * An optional weekly rest period, like Shabbat. FitBritt doesn't pick a religious calculation: the start and end are
 * the user's own choices, either clock times or a number of minutes around sunset. Sunset is worked out on the device
 * from coordinates the user gives, so nothing about where they are leaves the phone. Every time is built on the local
 * calendar, so daylight saving and travel are handled by the clock itself.
 */

export const DEFAULT_REST: RestSettings = {
  enabled: false, wording: 'shabbat',
  startMode: 'custom', startDay: 5, startTime: 18 * 60, startOffset: 18,
  endMode: 'custom', endDay: 6, endTime: 19 * 60, nightfallMinutes: 45,
  place: null, keepFood: true, keepOther: false, calmToday: true,
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * Sunset on a date, as an instant, using the NOAA solar equations. Accurate to a minute or two, which is why the
 * offsets are the user's to set. Null where the sun doesn't set that day.
 */
export function sunset(date: DateKey, lat: number, lon: number): Date | null {
  const [y, m, d] = date.split('-').map(Number);
  const dayOfYear = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86_400_000);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const g = ((2 * Math.PI) / (leap ? 366 : 365)) * (dayOfYear - 1);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosHa = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(decl)) - Math.tan(rad(lat)) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return null;
  const minutesUtc = 720 - 4 * (lon - deg(Math.acos(cosHa))) - eqTime;
  // Sunset in the Americas can fall after midnight UTC, which is still the same local evening.
  return new Date(Date.UTC(y, m - 1, d) + Math.round(minutesUtc * 60_000));
}

export interface RestPeriod { start: Date; end: Date; startDate: DateKey; endDate: DateKey; bySunset: boolean }

/** The first date on or after `date` that falls on `day` of the week. */
const nextWeekday = (date: DateKey, day: number) => addDays(date, (day - weekday(date) + 7) % 7);

function startOf(r: RestSettings, date: DateKey): { at: Date; bySunset: boolean } {
  if (r.startMode === 'sunset' && r.place) {
    const sun = sunset(date, r.place.lat, r.place.lon);
    if (sun) return { at: new Date(sun.getTime() - r.startOffset * 60_000), bySunset: true };
  }
  return { at: atMinutes(date, r.startTime), bySunset: false };
}
function endOf(r: RestSettings, date: DateKey): Date {
  if (r.endMode !== 'custom' && r.place) {
    const sun = sunset(date, r.place.lat, r.place.lon);
    if (sun) return new Date(sun.getTime() + (r.endMode === 'nightfall' ? r.nightfallMinutes : 0) * 60_000);
  }
  return atMinutes(date, r.endTime);
}

/** The rest period that starts in the week holding `date`, counting from its start day. */
export function periodFrom(r: RestSettings, startDate: DateKey): RestPeriod {
  const length = (r.endDay - r.startDay + 7) % 7;
  const endDate = addDays(startDate, length);
  const { at, bySunset } = startOf(r, startDate);
  let end = endOf(r, endDate);
  // A period always has some length, even if the settings briefly say otherwise.
  if (end <= at) end = new Date(at.getTime() + 60 * 60_000);
  return { start: at, end, startDate, endDate, bySunset };
}

/** Every rest period touching the days from `from` to `to`, oldest first. */
export function restPeriods(r: RestSettings, from: DateKey, to: DateKey): RestPeriod[] {
  if (!r.enabled) return [];
  const out: RestPeriod[] = [];
  for (let d = nextWeekday(addDays(from, -7), r.startDay); d <= to; d = addDays(d, 7)) {
    const p = periodFrom(r, d);
    if (toKey(p.end) >= from) out.push(p);
  }
  return out;
}

export const during = (periods: RestPeriod[], at: Date) => periods.find((p) => at >= p.start && at < p.end) ?? null;
export const restAt = (r: RestSettings, at: Date) => during(restPeriods(r, toKey(at), toKey(at)), at);

/** Dates fully or partly inside a rest period. */
export function restDates(periods: RestPeriod[]): Set<DateKey> {
  const out = new Set<DateKey>();
  for (const p of periods) for (let d = toKey(p.start); d <= toKey(p.end); d = addDays(d, 1)) out.add(d);
  return out;
}
/** A date whose daytime is all rest: nothing is planned on it. */
export function wholeRestDates(periods: RestPeriod[]): Set<DateKey> {
  const out = new Set<DateKey>();
  for (const p of periods) for (let d = addDays(toKey(p.start), 1); d < toKey(p.end); d = addDays(d, 1)) out.add(d);
  for (const p of periods) if (toKey(p.end) !== toKey(p.start) && p.end.getHours() >= 17) out.add(toKey(p.end));
  return out;
}

const EXERCISE: NotificationCategory[] = ['gym', 'movement', 'return'];
const FOOD: NotificationCategory[] = ['meal', 'prep', 'grocery'];
/** During rest, exercise reminders never go out. Food and everything else follow the user's choices. */
export function quietDuringRest(category: NotificationCategory, r: RestSettings): boolean {
  if (EXERCISE.includes(category)) return true;
  if (FOOD.includes(category)) return !r.keepFood;
  return !r.keepOther;
}

export interface RestWords { name: string; greeting: (first: string) => string; lines: string[]; begins: string; short: string }
export function restWords(r: RestSettings): RestWords {
  if (r.wording === 'shabbat') {
    return {
      name: 'Shabbat', short: 'Shabbat',
      greeting: (first) => `Shabbat Shalom${first ? `, ${first}` : ''}.`,
      lines: ['Take time to rest, reconnect and be present.', 'Rest is part of the rhythm.'],
      begins: 'Shabbat begins',
    };
  }
  return {
    name: 'Weekly rest', short: 'Rest',
    greeting: (first) => `Rest well${first ? `, ${first}` : ''}.`,
    lines: ['Take time to rest, reconnect and be present.', 'Rest is part of the rhythm.'],
    begins: 'Your rest begins',
  };
}

const PART = (d: Date) => (d.getHours() >= 15 ? 'evening' : d.getHours() >= 12 ? 'afternoon' : 'morning');
/** "Friday evening at 4:21 PM", or "Friday evening" when only the shape matters. */
export function describeTime(d: Date, exact = true): string {
  const day = WEEKDAYS[d.getDay()];
  return exact ? `${day} at ${formatTime(d.getHours() * 60 + d.getMinutes())}` : `${day} ${PART(d)}`;
}

/** Rounded to about a kilometre: close enough for sunset, and no more precise than it needs to be. */
export const roundPlace = (lat: number, lon: number) => ({ lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 });
export const validPlace = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

