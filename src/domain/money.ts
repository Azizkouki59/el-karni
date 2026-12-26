import { toWesternDigits } from './digits';
import type { Millimes } from './types';

export const MILLIMES_PER_DINAR = 1000;

/** 43000 → "43,000". The sign is dropped: see formatSigned. */
export function formatMoney(amount: Millimes): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError('Money must be a whole number of millimes');
  const value = Math.abs(amount);
  const millimes = value % MILLIMES_PER_DINAR;
  const dinars = (value - millimes) / MILLIMES_PER_DINAR;
  return `${dinars},${String(millimes).padStart(3, '0')}`;
}

export function formatSigned(amount: Millimes): string {
  return (amount < 0 ? '−' : '+') + formatMoney(amount);
}

/** For limits: 100000 → "100", but 62500 → "62,500". */
export function formatWhole(amount: Millimes): string {
  return formatMoney(amount).replace(/,000$/, '');
}

/**
 * Reads an amount typed in dinars, with a comma or a dot before the millimes.
 * Works on the digits themselves, so no floating point is involved.
 * Returns null when the text is not a clear, positive or zero amount.
 */
export function parseMoney(text: string): Millimes | null {
  const match = /^(\d{0,7})(?:[.,٫](\d{0,3}))?$/.exec(toWesternDigits(text).trim());
  if (!match) return null;
  const dinars = match[1] ?? '';
  const millimes = match[2] ?? '';
  if (dinars === '' && millimes === '') return null;
  return Number(dinars || '0') * MILLIMES_PER_DINAR + Number(millimes.padEnd(3, '0'));
}

/**
 * Many people say and type prices in millimes: "4500" for 4,500 dinars.
 * When a number at or above the threshold is typed without a comma, returns that
 * other reading, so the screen can ask which one was meant.
 */
export function misreadMillimes(text: string, threshold: number): Millimes | null {
  const digits = toWesternDigits(text).trim();
  if (!/^\d{1,7}$/.test(digits)) return null;
  const value = Number(digits);
  return value >= threshold ? value : null;
}
