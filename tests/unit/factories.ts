import type { Entry, EntryType } from '../../src/domain/types';

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${++counter}`;

export function makeEntry(amount: number, over: Partial<Entry> = {}): Entry {
  const type: EntryType = amount < 0 ? 'payment' : 'credit';
  return {
    id: nextId('entry'),
    shop_id: 'shop',
    customer_id: 'customer',
    type,
    amount_millimes: amount,
    lines: [],
    over_limit: false,
    reverses_entry_id: null,
    created_at: '2026-12-26T10:00:00.000Z',
    ...over,
  };
}
