import { limitUse } from './limit';
import type { Entry, EntryLine, IsoTime, Millimes } from './types';

export type LedgerErrorCode =
  | 'invalid_amount'
  | 'over_limit'
  | 'payment_above_balance'
  | 'already_reversed'
  | 'reversal_below_zero'
  | 'opening_exists'
  | 'balance_not_zero'
  | 'not_found';

/** A rule of the ledger refused the action. Nothing has been saved. */
export class LedgerError extends Error {
  constructor(readonly code: LedgerErrorCode) {
    super(code);
    this.name = 'LedgerError';
  }
}

interface NewEntry {
  id: string;
  shop_id: string;
  customer_id: string;
  created_at: IsoTime;
}

const isPositiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

export function balanceOf(entries: readonly Entry[]): Millimes {
  return entries.reduce((sum, entry) => sum + entry.amount_millimes, 0);
}

export function balancesByCustomer(entries: readonly Entry[]): Map<string, Millimes> {
  const balances = new Map<string, Millimes>();
  for (const entry of entries) {
    balances.set(entry.customer_id, (balances.get(entry.customer_id) ?? 0) + entry.amount_millimes);
  }
  return balances;
}

export function lineTotal(line: EntryLine): Millimes {
  return line.kind === 'product' ? line.qty * line.unit_price_millimes : line.amount_millimes;
}

export function linesTotal(lines: readonly EntryLine[]): Millimes {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

function isValidLine(line: EntryLine): boolean {
  return line.kind === 'product'
    ? isPositiveInteger(line.qty) && isPositiveInteger(line.unit_price_millimes)
    : isPositiveInteger(line.amount_millimes);
}

export function buildCredit(input: NewEntry & {
  lines: EntryLine[];
  /** All the customer's entries so far. */
  entries: readonly Entry[];
  limit_millimes: Millimes;
  overLimitAccepted: boolean;
}): Entry {
  const { lines, entries, limit_millimes, overLimitAccepted, ...ids } = input;
  if (lines.length === 0 || !lines.every(isValidLine)) throw new LedgerError('invalid_amount');
  const amount = linesTotal(lines);
  const over = limitUse(balanceOf(entries) + amount, limit_millimes).status === 'over';
  if (over && !overLimitAccepted) throw new LedgerError('over_limit');
  return { ...ids, type: 'credit', amount_millimes: amount, lines, over_limit: over, reverses_entry_id: null };
}

export function buildPayment(input: NewEntry & { amount_millimes: Millimes; entries: readonly Entry[] }): Entry {
  const { amount_millimes, entries, ...ids } = input;
  if (!isPositiveInteger(amount_millimes)) throw new LedgerError('invalid_amount');
  if (amount_millimes > balanceOf(entries)) throw new LedgerError('payment_above_balance');
  return { ...ids, type: 'payment', amount_millimes: -amount_millimes, lines: [], over_limit: false, reverses_entry_id: null };
}

/** The debt already written in the old paper notebook. */
export function buildOpening(input: NewEntry & { amount_millimes: Millimes; entries: readonly Entry[] }): Entry {
  const { amount_millimes, entries, ...ids } = input;
  if (!isPositiveInteger(amount_millimes)) throw new LedgerError('invalid_amount');
  if (activeOpening(entries)) throw new LedgerError('opening_exists');
  return { ...ids, type: 'opening', amount_millimes, lines: [], over_limit: false, reverses_entry_id: null };
}

export function activeOpening(entries: readonly Entry[]): Entry | undefined {
  const reversed = reversedIds(entries);
  return entries.find((entry) => entry.type === 'opening' && !reversed.has(entry.id));
}

/** Corrects a mistake with an opposite entry. The original stays as it was. */
export function buildReversal(input: {
  id: string;
  created_at: IsoTime;
  original: Entry;
  entries: readonly Entry[];
}): Entry {
  const { id, created_at, original, entries } = input;
  if (original.type === 'reversal' || reversedIds(entries).has(original.id)) throw new LedgerError('already_reversed');
  if (balanceOf(entries) - original.amount_millimes < 0) throw new LedgerError('reversal_below_zero');
  return {
    id,
    shop_id: original.shop_id,
    customer_id: original.customer_id,
    type: 'reversal',
    amount_millimes: -original.amount_millimes,
    lines: original.lines,
    over_limit: false,
    reverses_entry_id: original.id,
    created_at,
  };
}

/** Ids of the entries that have been undone. */
export function reversedIds(entries: readonly Entry[]): Set<string> {
  return new Set(entries.flatMap((entry) => (entry.reverses_entry_id ? [entry.reverses_entry_id] : [])));
}

/** "2 حليب، 1 سكّر". Free amounts show their label, or the given word without one. */
export function describeLines(lines: readonly EntryLine[], unnamed: string): string {
  return lines.map((line) => (line.kind === 'product' ? `${line.qty} ${line.name}` : line.label ?? unnamed)).join('، ');
}
