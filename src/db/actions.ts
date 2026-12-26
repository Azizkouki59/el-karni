import {
  balanceOf,
  buildCredit,
  buildOpening,
  buildPayment,
  buildReversal,
  LedgerError,
} from '../domain/ledger';
import { nextTime } from '../domain/sync';
import type { Entry, IsoTime, Millimes } from '../domain/types';
import type { Collection } from 'dexie';
import type { ShopDb } from './db';

/**
 * Every change to the shop's data goes through this file. Each action is one
 * transaction: it is saved completely or not at all.
 */

const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

async function shopId(db: ShopDb): Promise<string> {
  const shop = await db.shop.toCollection().first();
  if (!shop) throw new LedgerError('not_found');
  return shop.id;
}

/** Edits records that can change, and dates the edit. */
const edit = <T extends { updated_at: IsoTime }>(rows: Collection<T, string>, change: (row: T) => Partial<T>) =>
  rows.modify((row) => { Object.assign(row, change(row), { updated_at: nextTime(row.updated_at) }); });

const customerRow = (db: ShopDb, id: string) => db.customer.where('id').equals(id);

const entriesOf = (db: ShopDb, customerId: string) => db.entry.where({ customer_id: customerId }).toArray();

// ---------------------------------------------------------------- shop

export async function setUpShop(db: ShopDb, name: string): Promise<void> {
  await db.transaction('rw', db.shop, async () => {
    if ((await db.shop.count()) > 0) return;
    const created_at = now();
    await db.shop.add({ id: newId(), name, created_at, updated_at: created_at });
  });
}

export async function renameShop(db: ShopDb, name: string): Promise<void> {
  await edit(db.shop.toCollection(), () => ({ name }));
}

// ---------------------------------------------------------------- customers

export interface CustomerDetails {
  name: string;
  phone: string | null;
}

export async function addCustomer(
  db: ShopDb,
  input: CustomerDetails & { limit_millimes: Millimes; opening_millimes: Millimes | null },
): Promise<string> {
  const { opening_millimes, ...details } = input;
  return db.transaction('rw', db.shop, db.customer, db.entry, async () => {
    const id = newId();
    const created_at = now();
    await db.customer.add({ id, shop_id: await shopId(db), ...details, archived: false, created_at, updated_at: created_at });
    if (opening_millimes) await addOpening(db, { customer_id: id, amount_millimes: opening_millimes });
    return id;
  });
}

export async function updateCustomer(db: ShopDb, id: string, details: CustomerDetails): Promise<void> {
  await edit(customerRow(db, id), () => details);
}

export async function changeLimit(db: ShopDb, id: string, delta: Millimes, minimum: Millimes): Promise<void> {
  const found = await edit(customerRow(db, id), ({ limit_millimes }) => ({ limit_millimes: Math.max(minimum, limit_millimes + delta) }));
  if (found === 0) throw new LedgerError('not_found');
}

async function requireNothingOwed(db: ShopDb, customerId: string): Promise<void> {
  if (balanceOf(await entriesOf(db, customerId)) !== 0) throw new LedgerError('balance_not_zero');
}

export async function setCustomerArchived(db: ShopDb, id: string, archived: boolean): Promise<void> {
  await db.transaction('rw', db.customer, db.entry, async () => {
    if (archived) await requireNothingOwed(db, id);
    await edit(customerRow(db, id), () => ({ archived }));
  });
}

/** Removes the personal details for good. The anonymous amounts stay in the ledger. */
export async function eraseCustomer(db: ShopDb, id: string): Promise<void> {
  await db.transaction('rw', db.customer, db.entry, async () => {
    await requireNothingOwed(db, id);
    await edit(customerRow(db, id), () => ({ name: '', phone: null, archived: true }));
  });
}

// ---------------------------------------------------------------- ledger

/** `entry_id` is chosen when the screen opens, so a double tap cannot save twice. */
export interface CreditInput {
  entry_id: string;
  customer_id: string;
  amount_millimes: Millimes;
  /** What the customer took, if the owner wrote it. */
  label: string | null;
  overLimitAccepted: boolean;
}

export async function recordCredit(db: ShopDb, input: CreditInput): Promise<Entry> {
  return db.transaction('rw', db.customer, db.entry, async () => {
    const saved = await db.entry.get(input.entry_id);
    if (saved) return saved;
    const customer = await db.customer.get(input.customer_id);
    if (!customer) throw new LedgerError('not_found');
    const entry = buildCredit({
      id: input.entry_id,
      shop_id: customer.shop_id,
      customer_id: customer.id,
      created_at: now(),
      lines: [{ kind: 'free', label: input.label, amount_millimes: input.amount_millimes }],
      entries: await entriesOf(db, customer.id),
      limit_millimes: customer.limit_millimes,
      overLimitAccepted: input.overLimitAccepted,
    });
    await db.entry.add(entry);
    return entry;
  });
}

export async function recordPayment(
  db: ShopDb,
  input: { entry_id: string; customer_id: string; amount_millimes: Millimes },
): Promise<Entry> {
  return db.transaction('rw', db.customer, db.entry, async () => {
    const saved = await db.entry.get(input.entry_id);
    if (saved) return saved;
    const customer = await db.customer.get(input.customer_id);
    if (!customer) throw new LedgerError('not_found');
    const entry = buildPayment({
      id: input.entry_id,
      shop_id: customer.shop_id,
      customer_id: customer.id,
      created_at: now(),
      amount_millimes: input.amount_millimes,
      entries: await entriesOf(db, customer.id),
    });
    await db.entry.add(entry);
    return entry;
  });
}

export async function addOpening(
  db: ShopDb,
  input: { customer_id: string; amount_millimes: Millimes },
): Promise<Entry> {
  return db.transaction('rw', db.customer, db.entry, async () => {
    const customer = await db.customer.get(input.customer_id);
    if (!customer) throw new LedgerError('not_found');
    const entry = buildOpening({
      id: newId(),
      shop_id: customer.shop_id,
      customer_id: customer.id,
      created_at: now(),
      amount_millimes: input.amount_millimes,
      entries: await entriesOf(db, customer.id),
    });
    await db.entry.add(entry);
    return entry;
  });
}

/** Corrects a mistake by adding the opposite entry. */
export async function undoEntry(db: ShopDb, entryId: string): Promise<Entry> {
  return db.transaction('rw', db.entry, async () => {
    const original = await db.entry.get(entryId);
    if (!original) throw new LedgerError('not_found');
    const reversal = buildReversal({
      id: newId(),
      created_at: now(),
      original,
      entries: await entriesOf(db, original.customer_id),
    });
    await db.entry.add(reversal);
    return reversal;
  });
}

// ---------------------------------------------------------------- things that ran out

// By name, not by id: two phones may each hold a record for the same name.
const named = (db: ShopDb, name: string) => db.to_buy.filter((item) => item.name === name);

/** Puts a name on the list. A name that is already known goes back on it instead of appearing twice. */
export async function addToBuy(db: ShopDb, name: string): Promise<void> {
  await db.transaction('rw', db.shop, db.to_buy, async () => {
    if ((await edit(named(db, name), () => ({ bought_at: null, removed: false }))) > 0) return;
    const created_at = now();
    await db.to_buy.add({ id: newId(), shop_id: await shopId(db), name, bought_at: null, removed: false, created_at, updated_at: created_at });
  });
}

export async function setBought(db: ShopDb, name: string, bought: boolean): Promise<void> {
  const bought_at = bought ? now() : null;
  await edit(named(db, name), () => ({ bought_at }));
}

export async function removeToBuy(db: ShopDb, name: string): Promise<void> {
  await edit(named(db, name), () => ({ removed: true }));
}
