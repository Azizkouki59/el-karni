import type { ShopDb } from '../db/db';
import { latest, latestCustomer } from '../domain/sync';
import type { Customer, Entry, Shop, ToBuy } from '../domain/types';

/**
 * Keeps the phone and the account the same. The phone is complete without it: a sync
 * only copies, in both directions, and can stop at any moment without harm.
 *
 * Nothing marks a record "to send" when it is saved. What must be sent is worked out
 * from the data itself: every record the server has not confirmed. So nothing can be
 * forgotten, whatever interrupted the app.
 */

export interface Changes {
  shop: Shop[];
  customer: Customer[];
  entry: Entry[];
  to_buy: ToBuy[];
}

export interface Pulled extends Omit<Changes, 'shop'> {
  /** The account's shop, or null when it has none yet. */
  shop: Shop | null;
  next: number;
  more: boolean;
}

export interface Remote {
  userId: string;
  pull(since: number): Promise<Pulled>;
  push(changes: Partial<Changes>): Promise<void>;
}

export type SyncOutcome =
  | { kind: 'done' }
  /** Neither the phone nor the account has a shop. */
  | { kind: 'no_shop' }
  /** The phone holds another shop than the account. Nothing was changed on either side. */
  | { kind: 'other_shop'; shop: Shop };

/** The phone's data was replaced while the server was answering. The next sync starts afresh. */
export class ChangedMeanwhile extends Error {}

const BATCH = 500;
const keyOf = (table: keyof Changes, id: string) => `${table}:${id}`;

export async function syncOnce(db: ShopDb, remote: Remote): Promise<SyncOutcome> {
  await switchTo(db, remote.userId);
  const mine = await db.shop.toCollection().first();
  const since = mine ? await readCursor(db) : 0;
  const pulled = await pullAll(remote, since);

  if (!pulled.shop) {
    if (!mine) return { kind: 'no_shop' };
    await forgetSent(db);
  } else if (pulled.shop.id === mine?.id) {
    await merge(db, pulled, since);
  } else if (await hasCustomers(db)) {
    return { kind: 'other_shop', shop: pulled.shop };
  } else {
    await replaceWith(db, pulled);
  }

  for await (const batch of unsent(db)) {
    await remote.push(batch);
    await markSent(db, batch);
  }
  await db.meta.put({ key: 'last_sync_at', value: new Date().toISOString() });
  return { kind: 'done' };
}

/** After the owner said yes: the account's shop takes the place of everything on the phone. */
export async function takeAccountShop(db: ShopDb, remote: Remote): Promise<void> {
  const pulled = await pullAll(remote, 0);
  if (pulled.shop) await replaceWith(db, pulled);
}

type Edited = Exclude<keyof Changes, 'entry'>;
const EDITED: Edited[] = ['shop', 'customer', 'to_buy'];

async function unsentEdited<T extends { id: string; updated_at: string }>(db: ShopDb, name: Edited, rows: T[]): Promise<T[]> {
  const sent = new Map((await db.sent.where('key').startsWith(`${name}:`).toArray()).map((s) => [s.key, s.updated_at]));
  return rows.filter((row) => sent.get(keyOf(name, row.id)) !== row.updated_at);
}

/**
 * Entries never change, so their ids are enough. There can be tens of thousands, and a
 * long read would make the owner wait to save a credit: ids first, then small groups.
 */
async function unsentEntryIds(db: ShopDb): Promise<string[]> {
  const sent = new Set(await db.sent.where('key').startsWith('entry:').primaryKeys());
  const waiting = (await db.entry.toCollection().primaryKeys()).filter((id) => !sent.has(keyOf('entry', id)));
  // An entry must reach the server before the one that undoes it.
  const undos = new Set(await db.entry.orderBy('reverses_entry_id').primaryKeys());
  return [...waiting.filter((id) => !undos.has(id)), ...waiting.filter((id) => undos.has(id))];
}

/** Records the server has not confirmed, in the order it must receive them. */
export async function* unsent(db: ShopDb): AsyncGenerator<Partial<Changes>> {
  const shop = await unsentEdited(db, 'shop', await db.shop.toArray());
  if (shop.length > 0) yield { shop };
  const customer = await unsentEdited(db, 'customer', await db.customer.toArray());
  for (const group of groupsOf(customer)) yield { customer: group };
  for (const ids of groupsOf(await unsentEntryIds(db))) {
    yield { entry: (await db.entry.bulkGet(ids)).filter((entry) => entry !== undefined) };
  }
  const to_buy = await unsentEdited(db, 'to_buy', await db.to_buy.toArray());
  for (const group of groupsOf(to_buy)) yield { to_buy: group };
}

/** How many records the server has not confirmed. Cheap: the screen asks after every change. */
export async function countUnsent(db: ShopDb): Promise<number> {
  const edited = await Promise.all(EDITED.map(async (name) => (await unsentEdited(db, name, await db[name].toArray())).length));
  // Only entries that are on this phone are ever marked as sent.
  const entries = (await db.entry.count()) - (await db.sent.where('key').startsWith('entry:').count());
  return edited.reduce((sum, n) => sum + n, entries);
}

function* groupsOf<T>(rows: T[]): Generator<T[]> {
  for (let i = 0; i < rows.length; i += BATCH) yield rows.slice(i, i + BATCH);
}

/** Everything is read before anything is written, so the owner never sees half a ledger. */
async function pullAll(remote: Remote, since: number): Promise<Pulled> {
  const all = await remote.pull(since);
  while (all.more) {
    const page = await remote.pull(all.next);
    // A record that changed between two pages comes twice: the later copy is the right one.
    all.customer.push(...page.customer);
    all.entry.push(...page.entry);
    all.to_buy.push(...page.to_buy);
    Object.assign(all, { shop: page.shop, next: page.next, more: page.more });
  }
  for (const table of ['customer', 'entry', 'to_buy'] as const) {
    Object.assign(all, { [table]: [...new Map(all[table].map((row) => [row.id, row])).values()] });
  }
  return all;
}

const idsOf = (rows: { id: string }[]) => rows.map((row) => row.id);

/** The rows to write on the phone, once `choose` has settled each pair. */
function changed<T>(mine: (T | undefined)[], theirs: T[], choose: (mine: T | undefined, theirs: T) => T): T[] {
  return theirs.map((row, i) => choose(mine[i], row)).filter((row, i) => row !== mine[i]);
}

async function merge(db: ShopDb, pulled: Pulled, since: number): Promise<void> {
  // What this phone sent comes back once. After a first upload that is the whole ledger,
  // and writing it again would block the owner's next credit for seconds.
  const confirmed = await db.sent.count();
  const incoming: Entry[] = [];
  for (const group of groupsOf(pulled.entry)) {
    const sent = await db.sent.bulkGet(group.map(({ id }) => keyOf('entry', id)));
    incoming.push(...group.filter((_, i) => !sent[i]));
  }

  await db.transaction('rw', [db.shop, db.customer, db.entry, db.to_buy, db.sent, db.meta], async () => {
    const shop = await db.shop.toCollection().first();
    if (shop?.id !== pulled.shop!.id || (await readCursor(db)) !== since || (await db.sent.count()) !== confirmed) throw new ChangedMeanwhile();

    await db.shop.bulkPut(changed([shop], [pulled.shop!], latest));
    await db.customer.bulkPut(changed(await db.customer.bulkGet(idsOf(pulled.customer)), pulled.customer, latestCustomer));
    await db.to_buy.bulkPut(changed(await db.to_buy.bulkGet(idsOf(pulled.to_buy)), pulled.to_buy, latest));

    const known = await db.entry.bulkGet(idsOf(incoming));
    const fresh = incoming.filter((_, i) => !known[i]);
    // Two phones may have undone the same entry while offline. One undo is enough.
    const undone = fresh.flatMap((e) => e.reverses_entry_id ?? []);
    const already = new Set((await db.entry.where('reverses_entry_id').anyOf(undone).toArray()).map((e) => e.reverses_entry_id));
    const added = fresh.filter((e) => !e.reverses_entry_id || !already.has(e.reverses_entry_id));
    await db.entry.bulkAdd(added);

    await rememberPulled(db, { ...pulled, entry: [...added, ...known.filter((e) => e !== undefined)] });
  });
}

async function replaceWith(db: ShopDb, pulled: Pulled): Promise<void> {
  await db.replaceAll(async () => {
    await db.shop.add(pulled.shop!);
    await db.customer.bulkAdd(pulled.customer);
    await db.entry.bulkAdd(pulled.entry);
    await db.to_buy.bulkAdd(pulled.to_buy);
    await rememberPulled(db, pulled);
  });
}

async function rememberPulled(db: ShopDb, { shop, customer, entry, to_buy, next }: Pulled): Promise<void> {
  await markSent(db, { shop: shop ? [shop] : [], customer, entry, to_buy });
  await db.meta.put({ key: 'sync_cursor', value: String(next) });
}

async function markSent(db: ShopDb, changes: Partial<Changes>): Promise<void> {
  const edited = EDITED.flatMap((table) =>
    (changes[table] ?? []).map(({ id, updated_at }) => ({ key: keyOf(table, id), updated_at })));
  const entries = (changes.entry ?? []).map(({ id }) => ({ key: keyOf('entry', id), updated_at: '' }));
  await db.sent.bulkPut([...edited, ...entries]);
}

/** What was confirmed to one account says nothing about another. */
async function switchTo(db: ShopDb, userId: string): Promise<void> {
  if ((await db.meta.get('sync_user'))?.value === userId) return;
  await db.transaction('rw', db.sent, db.meta, async () => {
    await forgetSent(db);
    await db.meta.delete('last_sync_at');
    await db.meta.put({ key: 'sync_user', value: userId });
  });
}

async function forgetSent(db: ShopDb): Promise<void> {
  await db.transaction('rw', db.sent, db.meta, async () => {
    await db.sent.clear();
    await db.meta.delete('sync_cursor');
  });
}

const readCursor = async (db: ShopDb) => Number((await db.meta.get('sync_cursor'))?.value ?? 0);

const hasCustomers = async (db: ShopDb) => (await db.customer.count()) + (await db.entry.count()) > 0;
