import type { TimeRange } from './dates';
import { reversedIds } from './ledger';
import type { Entry, Millimes } from './types';

/** Credit given and payments received in the range, without anything undone. */
export function dayTotals(entries: readonly Entry[], range: TimeRange): { credit: Millimes; payments: Millimes } {
  const reversed = reversedIds(entries);
  let credit = 0;
  let payments = 0;
  for (const entry of entries) {
    if (entry.created_at < range.from || entry.created_at >= range.to || reversed.has(entry.id)) continue;
    if (entry.type === 'credit') credit += entry.amount_millimes;
    if (entry.type === 'payment') payments -= entry.amount_millimes;
  }
  return { credit, payments };
}
