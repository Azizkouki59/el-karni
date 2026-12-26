import { describe, expect, it } from 'vitest';
import { dayRange } from '../../src/domain/dates';
import { dayTotals, productsToBuy } from '../../src/domain/summary';
import { makeEntry, makeMove, makeProduct } from './factories';
import { stockOf } from '../../src/domain/stock';

const now = new Date(2026, 11, 26, 18, 0);
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();
const today = dayRange(now);

describe('daily totals', () => {
  it('credit 4,100 + 5,900 = 10,000 and payment 27,000 (mockup)', () => {
    const entries = [
      makeEntry(4100, { created_at: at(26, 9) }),
      makeEntry(5900, { created_at: at(26, 10) }),
      makeEntry(-27000, { created_at: at(26, 11) }),
      makeEntry(5200, { created_at: at(25, 23) }),
      makeEntry(-20000, { created_at: at(25, 9) }),
    ];
    expect(dayTotals(entries, today)).toEqual({ credit: 10000, payments: 27000 });
  });

  it('leaves out old paper balances and anything undone', () => {
    const undone = makeEntry(5900, { created_at: at(26, 10) });
    const entries = [
      makeEntry(48300, { type: 'opening', created_at: at(26, 8) }),
      makeEntry(4100, { created_at: at(26, 9) }),
      undone,
      makeEntry(-5900, { type: 'reversal', reverses_entry_id: undone.id, created_at: at(26, 11) }),
    ];
    expect(dayTotals(entries, today)).toEqual({ credit: 4100, payments: 0 });
  });

  it('includes midnight and leaves out the next midnight', () => {
    const entries = [makeEntry(1000, { created_at: at(26, 0) }), makeEntry(2000, { created_at: at(27, 0) })];
    expect(dayTotals(entries, today).credit).toBe(1000);
  });
});

describe('products to buy', () => {
  it('lists out then low, without archived or never counted products', () => {
    const low = makeProduct({ name: 'قهوة', min_qty: 5 });
    const out = makeProduct({ name: 'هريسة', min_qty: 5 });
    const fine = makeProduct({ name: 'حليب', min_qty: 5 });
    const hidden = makeProduct({ name: 'تاي', archived: true });
    const never = makeProduct({ name: 'روز', needs_count: true });
    const stock = stockOf([makeMove(low.id, 4), makeMove(out.id, 0), makeMove(fine.id, 24), makeMove(hidden.id, 0)]);
    expect(productsToBuy([low, fine, hidden, never, out], stock).map((p) => p.name)).toEqual(['هريسة', 'قهوة']);
  });
});
