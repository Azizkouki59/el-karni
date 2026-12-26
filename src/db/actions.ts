import {
  balanceOf,
  buildCredit,
  buildOpening,
  buildPayment,
  buildReversal,
  LedgerError,
} from '../domain/ledger';
import { countDelta, movesForCredit, movesForReversal, type StockChange, stockOf } from '../domain/stock';
import type { Entry, EntryLine, IconKey, Millimes, Product, StockReason } from '../domain/types';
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

async function stockFor(db: ShopDb, productIds: string[]): Promise<Map<string, number>> {
  return stockOf(await db.stock_move.where('product_id').anyOf(productIds).toArray());
}

async function addMoves(
  db: ShopDb,
  changes: StockChange[],
  about: { shop_id: string; reason: StockReason; entry_id: string | null; created_at: string },
): Promise<void> {
  await db.stock_move.bulkAdd(changes.map((change) => ({ id: newId(), ...change, ...about })));
}

// ---------------------------------------------------------------- shop

export interface NewProduct {
  name: string;
  icon: IconKey;
  price_millimes: Millimes;
  min_qty: number;
  /** null when the owner has not counted it yet. */
  qty: number | null;
}

export async function setUpShop(db: ShopDb, input: { name: string; products: NewProduct[] }): Promise<void> {
  await db.transaction('rw', db.shop, db.product, db.stock_move, async () => {
    if ((await db.shop.count()) > 0) return;
    await db.shop.add({ id: newId(), name: input.name, created_at: now() });
    for (const product of input.products) await addProduct(db, product);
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
  products: { product_id: string; qty: number }[];
  free: { label: string | null; amount_millimes: Millimes }[];
  overLimitAccepted: boolean;
}

/** Saves the credit and takes the products out of the stock, together. */
export async function recordCredit(db: ShopDb, input: CreditInput): Promise<Entry> {
  return db.transaction('rw', db.customer, db.entry, db.product, db.stock_move, async () => {
    const saved = await db.entry.get(input.entry_id);
    if (saved) return saved;
    const customer = await db.customer.get(input.customer_id);
    if (!customer) throw new LedgerError('not_found');

    const productIds = input.products.map((item) => item.product_id);
    const products = new Map((await db.product.bulkGet(productIds)).flatMap((p) => (p ? [[p.id, p] as const] : [])));
    const lines: EntryLine[] = input.products.map(({ product_id, qty }) => {
      const product = products.get(product_id);
      if (!product) throw new LedgerError('not_found');
      return { kind: 'product', product_id, name: product.name, qty, unit_price_millimes: product.price_millimes };
    });
    lines.push(...input.free.map((item) => ({ kind: 'free' as const, ...item })));

    const created_at = now();
    const entry = buildCredit({
      id: input.entry_id,
      shop_id: customer.shop_id,
      customer_id: customer.id,
      created_at,
      lines,
      entries: await entriesOf(db, customer.id),
      limit_millimes: customer.limit_millimes,
      overLimitAccepted: input.overLimitAccepted,
    });
    const { changes, flagged } = movesForCredit(lines, await stockFor(db, productIds));
    await db.entry.add(entry);
    await addMoves(db, changes, { shop_id: customer.shop_id, reason: 'credit', entry_id: entry.id, created_at });
    for (const id of flagged) await db.product.update(id, { needs_count: true, updated_at: created_at });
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

/** Adds the opposite entry and gives back the stock the original took, together. */
export async function undoEntry(db: ShopDb, entryId: string): Promise<Entry> {
  return db.transaction('rw', db.entry, db.stock_move, async () => {
    const original = await db.entry.get(entryId);
    if (!original) throw new LedgerError('not_found');
    const created_at = now();
    const reversal = buildReversal({
      id: newId(),
      created_at,
      original,
      entries: await entriesOf(db, original.customer_id),
    });
    const changes = movesForReversal(await db.stock_move.where({ entry_id: entryId }).toArray(), entryId);
    await db.entry.add(reversal);
    await addMoves(db, changes, { shop_id: original.shop_id, reason: 'reversal', entry_id: reversal.id, created_at });
    return reversal;
  });
}

// ---------------------------------------------------------------- products and stock

export async function addProduct(db: ShopDb, input: NewProduct): Promise<string> {
  const { qty, ...details } = input;
  return db.transaction('rw', db.shop, db.product, db.stock_move, async () => {
    const id = newId();
    const created_at = now();
    const shop_id = await shopId(db);
    await db.product.add({ id, shop_id, ...details, needs_count: qty === null, archived: false, created_at, updated_at: created_at });
    if (qty !== null) await addMoves(db, [{ product_id: id, delta: qty }], { shop_id, reason: 'adjust', entry_id: null, created_at });
    return id;
  });
}

export async function updateProduct(
  db: ShopDb,
  id: string,
  details: Pick<Product, 'name' | 'icon' | 'price_millimes' | 'min_qty'>,
): Promise<void> {
  await db.product.update(id, { ...details, updated_at: now() });
}

export async function setProductArchived(db: ShopDb, id: string, archived: boolean): Promise<void> {
  await db.product.update(id, { archived, updated_at: now() });
}

export async function restock(db: ShopDb, productId: string, qty: number): Promise<void> {
  if (!Number.isSafeInteger(qty) || qty <= 0) throw new LedgerError('invalid_amount');
  await addMoves(db, [{ product_id: productId, delta: qty }], {
    shop_id: await shopId(db), reason: 'restock', entry_id: null, created_at: now(),
  });
}

/** One item less. Does nothing at 0. */
export async function takeOne(db: ShopDb, productId: string): Promise<void> {
  await db.transaction('rw', db.shop, db.stock_move, async () => {
    const qty = (await stockFor(db, [productId])).get(productId) ?? 0;
    if (qty <= 0) return;
    await addMoves(db, [{ product_id: productId, delta: -1 }], {
      shop_id: await shopId(db), reason: 'adjust', entry_id: null, created_at: now(),
    });
  });
}

/** The owner counted the shelf: the stock becomes that number and is trusted again. */
export async function setCount(db: ShopDb, productId: string, counted: number): Promise<void> {
  if (!Number.isSafeInteger(counted) || counted < 0) throw new LedgerError('invalid_amount');
  await db.transaction('rw', db.shop, db.product, db.stock_move, async () => {
    const current = (await stockFor(db, [productId])).get(productId) ?? 0;
    const created_at = now();
    await addMoves(db, [{ product_id: productId, delta: countDelta(current, counted) }], {
      shop_id: await shopId(db), reason: 'adjust', entry_id: null, created_at,
    });
    await db.product.update(productId, { needs_count: false, updated_at: created_at });
  });
}
