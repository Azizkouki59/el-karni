import { describe, expect, it } from 'vitest';
import { latest, latestCustomer, listToBuy, nextTime } from '../../src/domain/sync';
import type { Customer, ToBuy } from '../../src/domain/types';

const at = (minute: number) => `2026-12-26T10:${String(minute).padStart(2, '0')}:00.000Z`;
const customer = (minute: number, over: Partial<Customer> = {}): Customer => ({
  id: 'c', shop_id: 's', name: 'سناء', phone: '21620123456', limit_millimes: 80000, archived: false, created_at: at(0), updated_at: at(minute), ...over,
});
const erased = { name: '', phone: null, archived: true };

describe('the time of an edit', () => {
  it('is now, or just after the last edit when the clock was set back', () => {
    expect(nextTime(at(5), new Date(at(9)))).toBe(at(9));
    expect(nextTime(at(5), new Date(at(1)))).toBe('2026-12-26T10:05:00.001Z');
    expect(nextTime(at(5), new Date(at(5)))).toBe('2026-12-26T10:05:00.001Z');
  });
});

describe('two copies of a record', () => {
  it('the latest edit wins, and mine stays when they are equal', () => {
    const [old, recent] = [customer(1), customer(2)];
    expect(latest(old, recent)).toBe(recent);
    expect(latest(recent, old)).toBe(recent);
    expect(latest(undefined, old)).toBe(old);
    const mine = customer(1);
    expect(latest(mine, customer(1))).toBe(mine);
  });

  it('erased details stay erased against a later edit, from either side', () => {
    expect(latestCustomer(customer(1, erased), customer(5, { limit_millimes: 90000 })))
      .toMatchObject({ ...erased, limit_millimes: 90000, updated_at: '2026-12-26T10:05:00.001Z' });
    expect(latestCustomer(customer(5), customer(1, erased))).toMatchObject({ ...erased, updated_at: at(5) });
  });
});

describe('the list of what ran out', () => {
  const item = (id: string, name: string, minute: number, over: Partial<ToBuy> = {}): ToBuy => ({
    id, shop_id: 's', name, bought_at: null, removed: false, created_at: at(minute), updated_at: at(minute), ...over,
  });

  it('counts a name once: missing if any phone says so', () => {
    const { missing, bought } = listToBuy([
      item('1', 'سكّر', 3), item('2', 'حليب', 1, { bought_at: at(4) }), item('3', 'حليب', 2), item('4', 'زيت', 1, { bought_at: at(5) }),
      item('5', 'روز', 1, { removed: true }),
    ]);
    expect(missing.map((t) => t.id)).toEqual(['3', '1']);
    expect(bought.map((t) => t.id)).toEqual(['4']);
  });
});
