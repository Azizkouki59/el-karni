import type { TimeRange } from './dates';
import { reversedIds } from './ledger';
import { isToBuy, stockLevel } from './stock';
import type { Entry, Millimes, Product } from './types';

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

/** Products at or under their minimum: the empty ones first. */
export function productsToBuy(products: readonly Product[], stock: ReadonlyMap<string, number>): Product[] {
  const isEmpty = (product: Product) => stockLevel(stock, product.id).qty <= 0;
  return products
    .filter((product) => !product.archived && isToBuy(product, stockLevel(stock, product.id)))
    .sort((a, b) => Number(isEmpty(b)) - Number(isEmpty(a)));
}
