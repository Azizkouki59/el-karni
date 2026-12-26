import { describe, expect, it } from 'vitest';
import {
  balanceOf,
  buildCredit,
  buildPayment,
  buildReversal,
  describeLines,
  LedgerError,
  linesTotal,
  reversedIds,
} from '../../src/domain/ledger';
import type { EntryLine } from '../../src/domain/types';
import { makeEntry } from './factories';

const base = { id: 'new', shop_id: 'shop', customer_id: 'customer', created_at: '2026-12-26T12:00:00.000Z' };
const milk = (qty: number, price = 1350): EntryLine => ({
  kind: 'product', product_id: 'milk', name: 'حليب', qty, unit_price_millimes: price,
});
const coffee = (qty: number): EntryLine => ({
  kind: 'product', product_id: 'coffee', name: 'قهوة', qty, unit_price_millimes: 4500,
});

/** Runs the action and returns the code of the LedgerError it throws. */
function refusal(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof LedgerError) return error.code;
    throw error;
  }
  return 'accepted';
}

describe('balance (spec section 7)', () => {
  it('48,300 + 10,600 − 20,000 + 4,100 = 43,000', () => {
    expect(balanceOf([makeEntry(48300), makeEntry(10600), makeEntry(-20000), makeEntry(4100)])).toBe(43000);
  });

  it('is 0 with no entries', () => {
    expect(balanceOf([])).toBe(0);
  });
});

describe('credit', () => {
  it('2 × 1,350 and 1 × 4,500 on 74,500 with limit 80 adds 7,200: balance 81,700, over the limit', () => {
    const before = [makeEntry(74500)];
    const credit = buildCredit({ ...base, lines: [milk(2), coffee(1)], entries: before, limit_millimes: 80000, overLimitAccepted: true });
    expect(credit.amount_millimes).toBe(7200);
    expect(balanceOf([...before, credit])).toBe(81700);
    expect(credit.over_limit).toBe(true);
  });

  it('is refused above the limit until the owner accepts', () => {
    const attempt = () => buildCredit({ ...base, lines: [milk(2), coffee(1)], entries: [makeEntry(74500)], limit_millimes: 80000, overLimitAccepted: false });
    expect(refusal(attempt)).toBe('over_limit');
  });

  it('does not record an override when the limit is exactly reached', () => {
    const credit = buildCredit({ ...base, lines: [{ kind: 'free', label: null, amount_millimes: 5500 }], entries: [makeEntry(74500)], limit_millimes: 80000, overLimitAccepted: true });
    expect(credit.over_limit).toBe(false);
  });

  it('mixes products and a free amount', () => {
    expect(linesTotal([milk(2), { kind: 'free', label: 'خبز', amount_millimes: 250 }])).toBe(2950);
  });

  it.each<[string, EntryLine[]]>([
    ['no lines', []],
    ['zero quantity', [milk(0)]],
    ['half a unit', [milk(0.5)]],
    ['a negative free amount', [{ kind: 'free', label: null, amount_millimes: -100 }]],
    ['a fraction of a millime', [{ kind: 'free', label: null, amount_millimes: 10.5 }]],
  ])('refuses %s', (_name, lines) => {
    expect(refusal(() => buildCredit({ ...base, lines, entries: [], limit_millimes: 100000, overLimitAccepted: true }))).toBe('invalid_amount');
  });

  it('keeps the old price after a price change (spec section 7)', () => {
    const old = buildCredit({ ...base, lines: [milk(1, 1350)], entries: [], limit_millimes: 100000, overLimitAccepted: false });
    const recent = buildCredit({ ...base, id: 'later', lines: [milk(1, 1500)], entries: [old], limit_millimes: 100000, overLimitAccepted: false });
    expect(old.lines[0]).toMatchObject({ name: 'حليب', qty: 1, unit_price_millimes: 1350 });
    expect(old.amount_millimes).toBe(1350);
    expect(recent.amount_millimes).toBe(1500);
  });
});

describe('payment', () => {
  it('is stored as a negative amount', () => {
    expect(buildPayment({ ...base, amount_millimes: 20000, entries: [makeEntry(43000)] }).amount_millimes).toBe(-20000);
  });

  it('may pay the whole balance', () => {
    expect(buildPayment({ ...base, amount_millimes: 43000, entries: [makeEntry(43000)] }).amount_millimes).toBe(-43000);
  });

  it('above the balance is refused (spec section 7)', () => {
    expect(refusal(() => buildPayment({ ...base, amount_millimes: 43001, entries: [makeEntry(43000)] }))).toBe('payment_above_balance');
  });

  it('of zero is refused', () => {
    expect(refusal(() => buildPayment({ ...base, amount_millimes: 0, entries: [makeEntry(43000)] }))).toBe('invalid_amount');
  });
});

describe('reversal', () => {
  it('brings the balance back and points to the original', () => {
    const opening = makeEntry(43000);
    const credit = makeEntry(7200, { lines: [milk(2), coffee(1)] });
    const reversal = buildReversal({ id: 'undo', created_at: base.created_at, original: credit, entries: [opening, credit] });
    expect(reversal).toMatchObject({ type: 'reversal', amount_millimes: -7200, reverses_entry_id: credit.id });
    expect(balanceOf([opening, credit, reversal])).toBe(43000);
    expect(reversedIds([opening, credit, reversal])).toEqual(new Set([credit.id]));
  });

  it('happens only once, and is never itself reversed', () => {
    const credit = makeEntry(7200);
    const reversal = buildReversal({ id: 'undo', created_at: base.created_at, original: credit, entries: [credit] });
    const again = (original: typeof credit) => () => buildReversal({ id: 'undo2', created_at: base.created_at, original, entries: [credit, reversal] });
    expect(refusal(again(credit))).toBe('already_reversed');
    expect(refusal(again(reversal))).toBe('already_reversed');
  });

  it('is refused when the credit was already paid', () => {
    const credit = makeEntry(10000);
    expect(refusal(() => buildReversal({ id: 'undo', created_at: base.created_at, original: credit, entries: [credit, makeEntry(-10000)] }))).toBe('reversal_below_zero');
  });
});

describe('describeLines', () => {
  it('lists quantities, labels and unnamed amounts', () => {
    const lines: EntryLine[] = [milk(2), { kind: 'free', label: 'خبز', amount_millimes: 250 }, { kind: 'free', label: null, amount_millimes: 100 }];
    expect(describeLines(lines, 'حاجة أخرى')).toBe('2 حليب، خبز، حاجة أخرى');
  });
});
