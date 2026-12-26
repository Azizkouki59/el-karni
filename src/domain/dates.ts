import type { IsoTime } from './types';

const WEEKDAYS = ['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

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
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "السبت 26 ديسمبر" */
export function formatLongDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${dayAndMonth(date)}`;
}

/** اليوم, البارح, the weekday within the last week, then the date. */
export function formatDay(time: IsoTime, now: Date): string {
  const date = new Date(time);
  const ago = daysAgo(time, now);
  if (ago === 0) return 'اليوم';
  if (ago === 1) return 'البارح';
  if (ago > 1 && ago < 7) return WEEKDAYS[date.getDay()]!;
  return date.getFullYear() === now.getFullYear() ? dayAndMonth(date) : `${dayAndMonth(date)} ${date.getFullYear()}`;
}

/** "09:05" */
export function formatTime(time: IsoTime): string {
  const date = new Date(time);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
