import { beforeAll, describe, expect, it } from 'vitest';
import * as actions from '../../src/db/actions';
import type { ShopDb } from '../../src/db/db';
import { syncOnce } from '../../src/sync/engine';
import { newOwner, newPhone, type Owner, stranger } from './helpers';

/** Every way we could think of for one shop to reach another. All must fail. */

const TABLES = ['shop', 'customer', 'entry', 'to_buy'] as const;
const now = new Date().toISOString();
let victim: Owner;
let thief: Owner;
let phone: ShopDb;
let ids: { shop: string; customer: string; entry: string; to_buy: string };

beforeAll(async () => {
  [victim, thief] = await Promise.all([newOwner(), newOwner()]);
  for (const owner of [victim, thief]) {
    const db = newPhone();
    await actions.setUpShop(db, owner === victim ? 'الضحية' : 'السارق');
    await actions.addCustomer(db, { name: 'سناء', phone: '21620123456', limit_millimes: 80000, opening_millimes: 43000 });
    await actions.addToBuy(db, 'حليب');
    await syncOnce(db, owner.remote);
    if (owner === victim) phone = db;
  }
  const first = async (table: (typeof TABLES)[number]) => (await phone[table].toCollection().first())!.id;
  ids = { shop: await first('shop'), customer: await first('customer'), entry: await first('entry'), to_buy: await first('to_buy') };
});

const customer = (over: object) => ({ id: crypto.randomUUID(), name: 'x', phone: null, limit_millimes: 1, archived: false, created_at: now, updated_at: now, ...over });
const entry = (over: object) => ({
  id: crypto.randomUUID(), type: 'credit', amount_millimes: 1000, lines: [], over_limit: false, reverses_entry_id: null, created_at: now, ...over,
});

describe('reading another shop', () => {
  it.each(TABLES)('finds nothing in %s, with or without knowing the id', async (table) => {
    const own = await thief.client.from(table).select('*');
    expect(own.error).toBeNull();
    expect(own.data!.length).toBe(1);
    expect(own.data!.map((row) => row.id)).not.toContain(ids[table]);
    const aimed = await thief.client.from(table).select('*').eq('id', ids[table]);
    expect(aimed.data).toEqual([]);
  });

  it('a sync brings the own shop only', async () => {
    const pulled = await thief.remote.pull(0);
    expect(pulled.shop?.name).toBe('السارق');
    expect(JSON.stringify(pulled)).not.toContain(ids.shop);
  });

  it.each(TABLES)('without signing in, %s is refused', async (table) => {
    const { data, error } = await stranger().from(table).select('*');
    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it.each([['pull_changes', { since: 0 }], ['push_changes', { changes: {} }]])('without signing in, %s is refused', async (name, args) => {
    expect((await stranger().rpc(name, args)).error?.code).toBe('42501');
  });
});

describe('writing to another shop', () => {
  it('cannot add records, directly or through a sync', async () => {
    const { client, remote } = thief;
    const forged = entry({ shop_id: ids.shop, customer_id: ids.customer });
    expect((await client.from('entry').insert(forged)).error?.code).toBe('42501');
    expect((await client.from('customer').insert(customer({ shop_id: ids.shop }))).error?.code).toBe('42501');
    await expect(remote.push({ entry: [forged as never] })).rejects.toMatchObject({ problem: 'not_yours' });
    await expect(remote.push({ customer: [customer({ shop_id: ids.shop, id: ids.customer, updated_at: '2099-01-01T00:00:00Z' }) as never] }))
      .rejects.toMatchObject({ problem: 'not_yours' });
  });

  it('cannot attach an entry to another shop\'s customer', async () => {
    const mine = (await thief.client.from('shop').select('id').single()).data!.id;
    expect((await thief.client.from('entry').insert(entry({ shop_id: mine, customer_id: ids.customer }))).error?.code).toBe('23503');
  });

  it('cannot change records', async () => {
    for (const table of ['shop', 'customer', 'to_buy'] as const) {
      const { data } = await thief.client.from(table).update({ name: 'مسروق' }).eq('id', ids[table]).select();
      expect(data).toEqual([]);
    }
  });

  it('cannot take the shop over, or give a shop or record away', async () => {
    const { client, remote } = thief;
    await expect(remote.push({ shop: [{ id: ids.shop, name: 'مسروق', created_at: now, updated_at: '2099-01-01T00:00:00Z' }] })).rejects.toBeDefined();
    expect((await client.from('shop').insert({ id: crypto.randomUUID(), owner_id: victim.id, name: 'x', created_at: now, updated_at: now })).error?.code).toBe('42501');
    expect((await client.from('shop').update({ owner_id: victim.id }).neq('id', ids.shop)).error?.code).toBe('42501');
    expect((await client.from('customer').update({ shop_id: ids.shop }).neq('id', ids.customer)).error?.code).toBe('42501');
  });

  it('left everything as it was', async () => {
    const pulled = await victim.remote.pull(0);
    expect(pulled.shop?.name).toBe('الضحية');
    expect(pulled.customer.map((c) => c.name)).toEqual(['سناء']);
    expect(pulled.entry.map((e) => e.amount_millimes)).toEqual([43000]);
  });
});

describe('the ledger on the server', () => {
  it('cannot be edited or deleted, even by its owner', async () => {
    const { client } = victim;
    expect((await client.from('entry').update({ amount_millimes: 1 }).eq('id', ids.entry)).error?.code).toBe('42501');
    for (const table of TABLES) expect((await client.from(table).delete().eq('id', ids[table])).error?.code).toBe('42501');
    expect((await victim.remote.pull(0)).entry[0]?.amount_millimes).toBe(43000);
  });

  it('refuses entries that break its rules', async () => {
    const base = { shop_id: ids.shop, customer_id: ids.customer };
    for (const wrong of [
      { type: 'payment', amount_millimes: 1000 }, { type: 'credit', amount_millimes: -1000 }, { type: 'credit', amount_millimes: 0 },
      { type: 'reversal', amount_millimes: -1000 }, { type: 'credit', reverses_entry_id: ids.entry }, { type: 'gift' },
    ]) expect((await victim.client.from('entry').insert(entry({ ...base, ...wrong }))).error?.code).toBe('23514');
  });
});
