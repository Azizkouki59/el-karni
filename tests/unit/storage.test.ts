import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../../src/db/actions';
import { ShopDb } from '../../src/db/db';
import { balanceOf, LedgerError } from '../../src/domain/ledger';

let db: ShopDb;
let count = 0;

beforeEach(async () => {
  db = new ShopDb(`test-${++count}`);
  await actions.setUpShop(db, 'عطرية');
});
afterEach(() => db.delete());

const balance = async (id: string) => balanceOf(await db.entry.where({ customer_id: id }).toArray());
const customer = (opening: number | null = null, limit = 80000) =>
  actions.addCustomer(db, { name: 'سي منير', phone: null, limit_millimes: limit, opening_millimes: opening });
async function refusal(action: Promise<unknown>): Promise<string> {
  return action.then(() => 'accepted', (e: unknown) => (e instanceof LedgerError ? e.code : `unexpected: ${String(e)}`));
}
const credit = (customer_id: string, amount_millimes: number, over: Partial<actions.CreditInput> = {}) =>
  actions.recordCredit(db, { entry_id: crypto.randomUUID(), customer_id, amount_millimes, label: null, overLimitAccepted: false, ...over });

describe('credit', () => {
  it('credit of 2,700, then undo: the balance is back to its start (spec section 7)', async () => {
    const id = await customer(43000);
    const entry = await credit(id, 2700, { label: 'حليب' });
    expect(await balance(id)).toBe(45700);
    await actions.undoEntry(db, entry.id);
    expect(await balance(id)).toBe(43000);
    expect(await db.entry.count()).toBe(3);
  });

  it('keeps the amount and what it was for', async () => {
    const entry = await credit(await customer(), 700, { label: 'خبز' });
    expect(entry.lines).toEqual([{ kind: 'free', label: 'خبز', amount_millimes: 700 }]);
  });

  it('a double tap saves one entry', async () => {
    const id = await customer();
    const entry_id = crypto.randomUUID();
    await Promise.all([credit(id, 2700, { entry_id }), credit(id, 2700, { entry_id })]);
    expect(await db.entry.count()).toBe(1);
  });

  it('above the limit is refused until accepted, and the override is saved (spec section 7)', async () => {
    const id = await customer(74500);
    expect(await refusal(credit(id, 7200))).toBe('over_limit');
    expect(await balance(id)).toBe(74500);
    expect(await credit(id, 7200, { overLimitAccepted: true })).toMatchObject({ over_limit: true, amount_millimes: 7200 });
    expect(await balance(id)).toBe(81700);
  });

  it.each([0, -500, 0.5])('refuses the amount %s', async (amount) => {
    expect(await refusal(credit(await customer(), amount))).toBe('invalid_amount');
    expect(await db.entry.count()).toBe(0);
  });
});

describe('the ledger is append-only', () => {
  it('the database itself refuses to edit or delete an entry', async () => {
    const id = await customer(43000);
    const [entry] = await db.entry.toArray();
    await expect(db.entry.update(entry!.id, { amount_millimes: 1 })).rejects.toThrow();
    await expect(db.entry.delete(entry!.id)).rejects.toThrow();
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
    const entry = await credit(id, 2700);
    const results = await Promise.all([refusal(actions.undoEntry(db, entry.id)), refusal(actions.undoEntry(db, entry.id))]);
    expect(results.sort()).toEqual(['accepted', 'already_reversed']);
    expect(await balance(id)).toBe(0);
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

describe('things that ran out', () => {
  const list = async () => (await db.to_buy.toArray()).map((t) => [t.name, t.bought_at !== null]);

  it('go on the list, are ticked when bought, and come back', async () => {
    await actions.addToBuy(db, 'حليب');
    expect(await list()).toEqual([['حليب', false]]);
    await actions.setBought(db, 'حليب', true);
    expect(await list()).toEqual([['حليب', true]]);
    await actions.setBought(db, 'حليب', false);
    expect(await list()).toEqual([['حليب', false]]);
    await actions.removeToBuy(db, 'حليب');
    // The record stays, so that the owner's other phones learn that it was removed.
    expect(await db.to_buy.toArray()).toMatchObject([{ name: 'حليب', removed: true }]);
    await actions.addToBuy(db, 'حليب');
    expect(await db.to_buy.toArray()).toMatchObject([{ name: 'حليب', removed: false, bought_at: null }]);
  });

  it('are never listed twice: the same name comes back from the bought ones', async () => {
    await actions.addToBuy(db, 'حليب');
    await actions.addToBuy(db, 'حليب');
    await actions.setBought(db, 'حليب', true);
    await actions.addToBuy(db, 'حليب');
    expect(await list()).toEqual([['حليب', false]]);
  });
});

describe('a phone that used the first version', () => {
  it('keeps every record after the update', async () => {
    const name = `old-${count}`;
    const old = new Dexie(name);
    old.version(1).stores({
      shop: 'id', customer: 'id', entry: 'id, customer_id, created_at, &reverses_entry_id',
      product: 'id', stock_move: 'id, product_id, entry_id', meta: 'key',
    });
    const at = '2026-12-26T10:00:00.000Z';
    const line = { kind: 'product', product_id: 'milk', name: 'حليب', qty: 2, unit_price_millimes: 1350 };
    await old.table('shop').add({ id: 's', name: 'عطرية', created_at: at });
    await old.table('customer').add({ id: 'c', shop_id: 's', name: 'سناء', phone: null, limit_millimes: 80000, archived: false, created_at: at, updated_at: at });
    await old.table('entry').add({ id: 'e', shop_id: 's', customer_id: 'c', type: 'credit', amount_millimes: 2700, lines: [line], over_limit: false, reverses_entry_id: null, created_at: at });
    await old.table('product').add({ id: 'milk', shop_id: 's', name: 'حليب' });
    await old.table('stock_move').add({ id: 'm', shop_id: 's', product_id: 'milk', delta: -2, entry_id: 'e' });
    old.close();

    const updated = new ShopDb(name);
    expect(await Promise.all(updated.dataTables.map((t) => t.count()))).toEqual([1, 1, 1, 0, 1, 1]);
    expect((await updated.entry.get('e'))?.lines).toEqual([line]);
    await actions.undoEntry(updated, 'e');
    expect(balanceOf(await updated.entry.toArray())).toBe(0);
    await updated.delete();
  });

  it('also from the second version: edits get their dates', async () => {
    const name = `second-${count}`;
    const old = new Dexie(name);
    old.version(2).stores({
      shop: 'id', customer: 'id', entry: 'id, customer_id, created_at, &reverses_entry_id',
      product: 'id', stock_move: 'id, product_id, entry_id', meta: 'key', to_buy: 'id',
    });
    const at = '2026-12-26T10:00:00.000Z';
    const later = '2026-12-26T11:00:00.000Z';
    await old.table('shop').add({ id: 's', name: 'عطرية', created_at: at });
    await old.table('to_buy').bulkAdd([
      { id: '1', shop_id: 's', name: 'حليب', bought_at: null, created_at: at },
      { id: '2', shop_id: 's', name: 'سكّر', bought_at: later, created_at: at },
    ]);
    old.close();

    const updated = new ShopDb(name);
    expect(await updated.shop.toArray()).toEqual([{ id: 's', name: 'عطرية', created_at: at, updated_at: at }]);
    expect((await updated.to_buy.toArray()).map((t) => [t.updated_at, t.removed])).toEqual([[at, false], [later, false]]);
    await updated.delete();
  });
});
