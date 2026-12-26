import type { Entry, EntryType, Product, StockMove } from '../../src/domain/types';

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

export function makeProduct(over: Partial<Product> = {}): Product {
  return {
    id: nextId('product'),
    shop_id: 'shop',
    name: 'حليب',
    icon: 'carton',
    price_millimes: 1350,
    min_qty: 12,
    needs_count: false,
    archived: false,
    created_at: '2026-12-01T08:00:00.000Z',
    updated_at: '2026-12-01T08:00:00.000Z',
    ...over,
  };
}

export function makeMove(productId: string, delta: number, over: Partial<StockMove> = {}): StockMove {
  return {
    id: nextId('move'),
    shop_id: 'shop',
    product_id: productId,
    delta,
    reason: 'adjust',
    entry_id: null,
    created_at: '2026-12-01T08:00:00.000Z',
    ...over,
  };
}
