import { toWesternDigits } from '../domain/digits';

/** A typed whole number of items, or null when it is empty or not clear. */
export function readCount(text: string): number | null {
  const digits = toWesternDigits(text).trim();
  return /^\d{1,6}$/.test(digits) ? Number(digits) : null;
}
