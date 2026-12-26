import { S } from '../strings';
import type { IsoTime } from './types';

export interface TimeRange {
  /** Included. */
  from: IsoTime;
  /** Not included. */
  to: IsoTime;
}

/** The calendar day of the phone's own time zone. */
export function dayRange(date: Date): TimeRange {
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

export function daysAgo(time: IsoTime, now: Date): number {
  return dayNumber(now) - dayNumber(new Date(time));
}

function dayAndMonth(date: Date): string {
  return `${date.getDate()} ${S.dates.months[date.getMonth()]}`;
}

/** "السبت 26 ديسمبر" */
export function formatLongDate(date: Date): string {
  return `${S.dates.weekdays[date.getDay()]} ${dayAndMonth(date)}`;
}

/** Today, yesterday, the weekday within the last week, then the date. */
export function formatDay(time: IsoTime, now: Date): string {
  const date = new Date(time);
  const ago = daysAgo(time, now);
  if (ago === 0) return S.dates.today;
  if (ago === 1) return S.dates.yesterday;
  if (ago > 1 && ago < 7) return S.dates.weekdays[date.getDay()]!;
  return date.getFullYear() === now.getFullYear() ? dayAndMonth(date) : `${dayAndMonth(date)} ${date.getFullYear()}`;
}

/** "09:05" */
export function formatTime(time: IsoTime): string {
  const date = new Date(time);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
