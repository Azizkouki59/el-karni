import { describe, expect, it } from 'vitest';
import { formatMoney, misreadMillimes, parseMoney } from '../../src/domain/money';
import { STARTER_PRODUCTS } from '../../src/domain/starter';
import { S } from '../../src/strings';

describe('starter products', () => {
  const priced = STARTER_PRODUCTS.filter((p) => p.price !== null);

  it('offers a ready list with prices, and leaves unknown prices empty', () => {
    expect(priced.length).toBeGreaterThanOrEqual(15);
    expect(priced.length).toBeLessThan(STARTER_PRODUCTS.length);
  });

  it('has the regulated prices in millimes', () => {
    const price = Object.fromEntries(STARTER_PRODUCTS.map((p) => [p.key, p.price]));
    expect(price).toMatchObject({ milk: 1350, sugar: 1400, oil: 900, semolina: 790, couscous: 795, flour: 850 });
  });

  it('gives prices that read back unchanged from the price field, without a question', () => {
    for (const { price } of priced) {
      expect(misreadMillimes(formatMoney(price!), 100)).toBeNull();
      expect(parseMoney(formatMoney(price!))).toBe(price);
    }
  });

  it('gives each priced product the size its price is for, and has no key twice', () => {
    for (const p of priced) expect(S.starter.sizes[p.key], p.key).toBeTruthy();
    expect(new Set(STARTER_PRODUCTS.map((p) => p.key)).size).toBe(STARTER_PRODUCTS.length);
  });
});
