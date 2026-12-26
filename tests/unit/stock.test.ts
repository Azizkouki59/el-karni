import { describe, expect, it } from 'vitest';
import { countDelta, movesForCredit, movesForReversal, stockLevel, stockOf, stockStatus } from '../../src/domain/stock';
import type { EntryLine } from '../../src/domain/types';
import { makeMove, makeProduct } from './factories';

const line = (product_id: string, qty: number): EntryLine => ({ kind: 'product', product_id, name: 'حليب', qty, unit_price_millimes: 1350 });

describe('stock and credit (spec section 7)', () => {
  it('24, credit of 2, then undo: 22, then 24', () => {
    const start = [makeMove('milk', 24)];
    const { changes, flagged } = movesForCredit([line('milk', 2)], stockOf(start));
    expect(changes).toEqual([{ product_id: 'milk', delta: -2 }]);
    expect(flagged).toEqual([]);
    const sold = [...start, makeMove('milk', -2, { reason: 'credit', entry_id: 'e1' })];
    expect(stockOf(sold).get('milk')).toBe(22);
    expect(movesForReversal(sold, 'e1')).toEqual([{ product_id: 'milk', delta: 2 }]);
    expect(stockOf([...sold, makeMove('milk', 2, { reason: 'reversal' })]).get('milk')).toBe(24);
  });

  it('0, credit of 1: stock stays 0 and the product is flagged', () => {
    const { changes, flagged } = movesForCredit([line('harissa', 1)], stockOf([]));
    expect(changes).toEqual([]);
    expect(flagged).toEqual(['harissa']);
  });

  it('1, credit of 3: takes only 1, flags, and undo gives back only 1', () => {
    const { changes, flagged } = movesForCredit([line('milk', 3)], new Map([['milk', 1]]));
    expect(changes).toEqual([{ product_id: 'milk', delta: -1 }]);
    expect(flagged).toEqual(['milk']);
    expect(movesForReversal([makeMove('milk', -1, { entry_id: 'e1' })], 'e1')).toEqual([{ product_id: 'milk', delta: 1 }]);
  });

  it('never goes below 0 when a product appears on two lines', () => {
    const { changes } = movesForCredit([line('milk', 2), line('milk', 2)], new Map([['milk', 3]]));
    expect(changes).toEqual([{ product_id: 'milk', delta: -3 }]);
  });

  it('ignores free amounts', () => {
    expect(movesForCredit([{ kind: 'free', label: null, amount_millimes: 500 }], new Map())).toEqual({ changes: [], flagged: [] });
  });

  it('works out the correction that reaches a counted number', () => {
    expect(countDelta(3, 10)).toBe(7);
    expect(countDelta(10, 0)).toBe(-10);
  });
});

describe('stock status', () => {
  const product = makeProduct({ min_qty: 6 });
  it('is out at 0, low up to the minimum, fine above it', () => {
    expect(stockStatus(product, { qty: 0, counted: true })).toBe('out');
    expect(stockStatus(product, { qty: 6, counted: true })).toBe('low');
    expect(stockStatus(product, { qty: 7, counted: true })).toBe('ok');
  });
  it('asks for a count before anything else', () => {
    expect(stockStatus({ ...product, needs_count: true }, { qty: 0, counted: true })).toBe('needs_count');
  });
  it('knows a product that was never counted', () => {
    expect(stockLevel(new Map(), 'milk')).toEqual({ qty: 0, counted: false });
    expect(stockLevel(stockOf([makeMove('milk', 0)]), 'milk')).toEqual({ qty: 0, counted: true });
  });
});
