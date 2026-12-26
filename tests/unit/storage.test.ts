import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../../src/db/actions';
import { ShopDb } from '../../src/db/db';
import { balanceOf, LedgerError } from '../../src/domain/ledger';
import { stockOf } from '../../src/domain/stock';

let db: ShopDb;
let count = 0;

beforeEach(async () => {
  db = new ShopDb(`test-${++count}`);
  await actions.setUpShop(db, {
    name: 'عطرية',
    products: [
      { name: 'حليب', icon: 'carton', price_millimes: 1350, min_qty: 12, qty: 24 },
      { name: 'قهوة', icon: 'bag', price_millimes: 4500, min_qty: 5, qty: 4 },
      { name: 'هريسة', icon: 'can', price_millimes: 1900, min_qty: 5, qty: 0 },
      { name: 'روز', icon: 'bag', price_millimes: 3000, min_qty: 5, qty: null },
    ],
  });
});
afterEach(() => db.delete());

const productId = async (name: string) => (await db.product.toArray()).find((p) => p.name === name)!.id;
const qty = async (name: string) => stockOf(await db.stock_move.toArray()).get(await productId(name)) ?? 0;
const balance = async (id: string) => balanceOf(await db.entry.where({ customer_id: id }).toArray());
const customer = (opening: number | null = null, limit = 80000) =>
  actions.addCustomer(db, { name: 'سي منير', phone: null, limit_millimes: limit, opening_millimes: opening });
async function refusal(action: Promise<unknown>): Promise<string> {
  return action.then(() => 'accepted', (e: unknown) => (e instanceof LedgerError ? e.code : `unexpected: ${String(e)}`));
}
const credit = async (customer_id: string, name: string, n: number, over: Partial<actions.CreditInput> = {}) =>
  actions.recordCredit(db, {
    entry_id: crypto.randomUUID(), customer_id, products: [{ product_id: await productId(name), qty: n }], free: [], overLimitAccepted: false, ...over,
  });

describe('set up', () => {
  it('counts given quantities and asks to count the others', async () => {
    expect(await qty('حليب')).toBe(24);
    const rice = await db.product.get(await productId('روز'));
    expect(rice?.needs_count).toBe(true);
    expect((await db.product.get(await productId('هريسة')))?.needs_count).toBe(false);
  });
});

describe('credit', () => {
  it('stock 24, credit of 2, then undo: 22 then 24, balance back (spec section 7)', async () => {
    const id = await customer(43000);
    const entry = await credit(id, 'حليب', 2);
    expect(await qty('حليب')).toBe(22);
    expect(await balance(id)).toBe(45700);
    await actions.undoEntry(db, entry.id);
    expect(await qty('حليب')).toBe(24);
    expect(await balance(id)).toBe(43000);
    expect(await db.entry.count()).toBe(3);
  });

  it('stock 0, credit of 1: saved, stock 0, flagged (spec section 7)', async () => {
    const id = await customer();
    const entry = await credit(id, 'هريسة', 1);
    expect(await balance(id)).toBe(1900);
    expect(await qty('هريسة')).toBe(0);
    expect((await db.product.get(await productId('هريسة')))?.needs_count).toBe(true);
    await actions.undoEntry(db, entry.id);
    expect(await qty('هريسة')).toBe(0);
  });

  it('a failure half way saves neither the entry nor the stock', async () => {
    const id = await customer();
    const fail = () => { throw new Error('disk full'); };
    db.stock_move.hook('creating', fail);
    await expect(credit(id, 'حليب', 2)).rejects.toThrow();
    db.stock_move.hook('creating').unsubscribe(fail);
    expect(await db.entry.count()).toBe(0);
    expect(await qty('حليب')).toBe(24);
  });

  it('a double tap saves one entry', async () => {
    const id = await customer();
    const entry_id = crypto.randomUUID();
    await Promise.all([credit(id, 'حليب', 2, { entry_id }), credit(id, 'حليب', 2, { entry_id })]);
    expect(await db.entry.count()).toBe(1);
    expect(await qty('حليب')).toBe(22);
  });

  it('above the limit is refused until accepted, and the override is saved', async () => {
    const id = await customer(74500);
    const products = [{ product_id: await productId('حليب'), qty: 2 }, { product_id: await productId('قهوة'), qty: 1 }];
    const input = { entry_id: crypto.randomUUID(), customer_id: id, products, free: [], overLimitAccepted: false };
    expect(await refusal(actions.recordCredit(db, input))).toBe('over_limit');
    expect(await qty('حليب')).toBe(24);
    const entry = await actions.recordCredit(db, { ...input, overLimitAccepted: true });
    expect(entry).toMatchObject({ over_limit: true, amount_millimes: 7200 });
    expect(await balance(id)).toBe(81700);
  });

  it('old entries keep 1,350 when the price becomes 1,500 (spec section 7)', async () => {
    const id = await customer();
    const old = await credit(id, 'حليب', 1);
    const milk = (await db.product.get(await productId('حليب')))!;
    await actions.updateProduct(db, milk.id, { name: 'حليب', icon: milk.icon, price_millimes: 1500, min_qty: 12 });
    const recent = await credit(id, 'حليب', 1);
    expect((await db.entry.get(old.id))?.lines[0]).toMatchObject({ unit_price_millimes: 1350 });
    expect(recent.amount_millimes).toBe(1500);
    expect(await balance(id)).toBe(2850);
  });

  it('takes a free amount with products', async () => {
    const id = await customer();
    const entry = await credit(id, 'حليب', 1, { free: [{ label: 'خبز', amount_millimes: 250 }, { label: null, amount_millimes: 100 }] });
    expect(entry.amount_millimes).toBe(1700);
    expect(entry.lines).toHaveLength(3);
  });
});

describe('the ledger is append-only', () => {
  it('the database itself refuses to edit or delete an entry or a stock move', async () => {
    const id = await customer(43000);
    const [entry] = await db.entry.toArray();
    const [move] = await db.stock_move.toArray();
    await expect(db.entry.update(entry!.id, { amount_millimes: 1 })).rejects.toThrow();
    await expect(db.entry.delete(entry!.id)).rejects.toThrow();
    await expect(db.stock_move.update(move!.id, { delta: 99 })).rejects.toThrow();
    await expect(db.entry.clear()).rejects.toThrow();
    expect(await balance(id)).toBe(43000);
  });
});

describe('payment', () => {
  it('above the balance is refused and nothing is saved (spec section 7)', async () => {
    const id = await customer(43000);
    const pay = (amount: number) => actions.recordPayment(db, { entry_id: crypto.randomUUID(), customer_id: id, amount_millimes: amount });
    expect(await refusal(pay(43001))).toBe('payment_above_balance');
    expect(await db.entry.count()).toBe(1);
    await pay(43000);
    expect(await balance(id)).toBe(0);
  });

  it('two at the same time cannot go below zero', async () => {
    const id = await customer(10000);
    const pay = () => refusal(actions.recordPayment(db, { entry_id: crypto.randomUUID(), customer_id: id, amount_millimes: 10000 }));
    expect((await Promise.all([pay(), pay()])).sort()).toEqual(['accepted', 'payment_above_balance']);
    expect(await balance(id)).toBe(0);
  });
});

describe('undo', () => {
  it('works once, even when tapped twice', async () => {
    const id = await customer();
    const entry = await credit(id, 'حليب', 2);
    const results = await Promise.all([refusal(actions.undoEntry(db, entry.id)), refusal(actions.undoEntry(db, entry.id))]);
    expect(results.sort()).toEqual(['accepted', 'already_reversed']);
    expect(await qty('حليب')).toBe(24);
  });

  it('of a wrong old balance allows a corrected one', async () => {
    const id = await customer(48000);
    expect(await refusal(actions.addOpening(db, { customer_id: id, amount_millimes: 5000 }))).toBe('opening_exists');
    const [opening] = await db.entry.toArray();
    await actions.undoEntry(db, opening!.id);
    await actions.addOpening(db, { customer_id: id, amount_millimes: 48300 });
    expect(await balance(id)).toBe(48300);
  });
});

describe('customers', () => {
  it('with a balance cannot be archived or erased', async () => {
    const id = await customer(1000);
    expect(await refusal(actions.setCustomerArchived(db, id, true))).toBe('balance_not_zero');
    expect(await refusal(actions.eraseCustomer(db, id))).toBe('balance_not_zero');
  });

  it('can be erased: details go, amounts stay', async () => {
    const id = await actions.addCustomer(db, { name: 'سناء', phone: '21620123456', limit_millimes: 80000, opening_millimes: 5000 });
    await actions.recordPayment(db, { entry_id: crypto.randomUUID(), customer_id: id, amount_millimes: 5000 });
    await actions.eraseCustomer(db, id);
    expect(await db.customer.get(id)).toMatchObject({ name: '', phone: null, archived: true });
    expect(await db.entry.where({ customer_id: id }).count()).toBe(2);
  });
});

describe('stock', () => {
  it('restocks, corrects a count and clears the flag', async () => {
    const id = await productId('روز');
    await actions.restock(db, id, 10);
    expect(await qty('روز')).toBe(10);
    await actions.setCount(db, id, 7);
    expect(await qty('روز')).toBe(7);
    expect((await db.product.get(id))?.needs_count).toBe(false);
    expect((await db.stock_move.where({ product_id: id }).toArray()).map((m) => m.reason).sort()).toEqual(['adjust', 'restock']);
  });

  it('a minus tap never goes below 0', async () => {
    const id = await productId('هريسة');
    await actions.takeOne(db, id);
    expect(await qty('هريسة')).toBe(0);
  });
});
