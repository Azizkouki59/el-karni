import {
  balanceOf,
  buildCredit,
  buildOpening,
  buildPayment,
  buildReversal,
  LedgerError,
} from '../domain/ledger';
import type { Entry, Millimes } from '../domain/types';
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

const entriesOf = (db: ShopDb, customerId: string) => db.entry.where({ customer_id: customerId }).toArray();

// ---------------------------------------------------------------- shop

export async function setUpShop(db: ShopDb, name: string): Promise<void> {
  await db.transaction('rw', db.shop, async () => {
    if ((await db.shop.count()) > 0) return;
    await db.shop.add({ id: newId(), name, created_at: now() });
  });
}

export async function renameShop(db: ShopDb, name: string): Promise<void> {
  await db.shop.update(await shopId(db), { name });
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
  await db.customer.update(id, { ...details, updated_at: now() });
}

export async function changeLimit(db: ShopDb, id: string, delta: Millimes, minimum: Millimes): Promise<void> {
  await db.transaction('rw', db.customer, async () => {
    const customer = await db.customer.get(id);
    if (!customer) throw new LedgerError('not_found');
    const limit_millimes = Math.max(minimum, customer.limit_millimes + delta);
    await db.customer.update(id, { limit_millimes, updated_at: now() });
  });
}

async function requireNothingOwed(db: ShopDb, customerId: string): Promise<void> {
  if (balanceOf(await entriesOf(db, customerId)) !== 0) throw new LedgerError('balance_not_zero');
}

export async function setCustomerArchived(db: ShopDb, id: string, archived: boolean): Promise<void> {
  await db.transaction('rw', db.customer, db.entry, async () => {
    if (archived) await requireNothingOwed(db, id);
    await db.customer.update(id, { archived, updated_at: now() });
  });
}

/** Removes the personal details for good. The anonymous amounts stay in the ledger. */
export async function eraseCustomer(db: ShopDb, id: string): Promise<void> {
  await db.transaction('rw', db.customer, db.entry, async () => {
    await requireNothingOwed(db, id);
    await db.customer.update(id, { name: '', phone: null, archived: true, updated_at: now() });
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

/** Puts a name on the list. A name that is already known goes back on it instead of appearing twice. */
export async function addToBuy(db: ShopDb, name: string): Promise<void> {
  await db.transaction('rw', db.shop, db.to_buy, async () => {
    const known = (await db.to_buy.toArray()).find((item) => item.name === name);
    if (known) await db.to_buy.update(known.id, { bought_at: null });
    else await db.to_buy.add({ id: newId(), shop_id: await shopId(db), name, bought_at: null, created_at: now() });
  });
}

export async function setBought(db: ShopDb, id: string, bought: boolean): Promise<void> {
  await db.to_buy.update(id, { bought_at: bought ? now() : null });
}

export async function removeToBuy(db: ShopDb, id: string): Promise<void> {
  await db.to_buy.delete(id);
}
