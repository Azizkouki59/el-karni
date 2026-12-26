import type { EntryLine, Product, StockMove } from './types';

export interface StockChange {
  product_id: string;
  delta: number;
}

export interface StockLevel {
  qty: number;
  /** False until the first stock move: the quantity is unknown rather than 0. */
  counted: boolean;
}

export type StockStatus = 'needs_count' | 'out' | 'low' | 'ok';

/** Stock is always the sum of its moves. */
export function stockOf(moves: readonly StockMove[]): Map<string, number> {
  const stock = new Map<string, number>();
  for (const move of moves) stock.set(move.product_id, (stock.get(move.product_id) ?? 0) + move.delta);
  return stock;
}

export function stockLevel(stock: ReadonlyMap<string, number>, productId: string): StockLevel {
  return { qty: stock.get(productId) ?? 0, counted: stock.has(productId) };
}

/**
 * What a credit takes out of the stock. The stock stops at 0: when more is sold
 * than recorded, the product is flagged because its recorded stock was wrong.
 */
export function movesForCredit(
  lines: readonly EntryLine[],
  stock: ReadonlyMap<string, number>,
): { changes: StockChange[]; flagged: string[] } {
  const sold = new Map<string, number>();
  for (const line of lines) {
    if (line.kind === 'product') sold.set(line.product_id, (sold.get(line.product_id) ?? 0) + line.qty);
  }
  const changes: StockChange[] = [];
  const flagged: string[] = [];
  for (const [product_id, qty] of sold) {
    const available = Math.max(0, stock.get(product_id) ?? 0);
    const taken = Math.min(qty, available);
    if (taken > 0) changes.push({ product_id, delta: -taken });
    if (qty > available) flagged.push(product_id);
  }
  return { changes, flagged };
}

/** Gives back exactly what the entry took, which can be less than what it sold. */
export function movesForReversal(moves: readonly StockMove[], entryId: string): StockChange[] {
  return moves
    .filter((move) => move.entry_id === entryId && move.delta !== 0)
    .map((move) => ({ product_id: move.product_id, delta: -move.delta }));
}

export function countDelta(current: number, counted: number): number {
  return counted - current;
}

export function stockStatus(product: Pick<Product, 'min_qty' | 'needs_count'>, level: StockLevel): StockStatus {
  if (product.needs_count) return 'needs_count';
  if (level.qty <= 0) return 'out';
  return level.qty <= product.min_qty ? 'low' : 'ok';
}

/** True when the shelf needs refilling. Unknown until the product is first counted. */
export function isToBuy(product: Pick<Product, 'min_qty'>, level: StockLevel): boolean {
  return level.counted && level.qty <= product.min_qty;
}
