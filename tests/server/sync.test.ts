import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as actions from '../../src/db/actions';
import { exportBackup, restoreBackup } from '../../src/db/backup-store';
import type { ShopDb } from '../../src/db/db';
import { parseBackup } from '../../src/domain/backup';
import { balanceOf } from '../../src/domain/ledger';
import { listToBuy } from '../../src/domain/sync';
import { type Changes, countUnsent, type Remote, syncOnce, takeAccountShop, unsent } from '../../src/sync/engine';
import { contents, newOwner, newPhone, type Owner } from './helpers';

let owner: Owner;
let phone: ShopDb;
let sana: string;

const credit = (db: ShopDb, amount_millimes: number, customer_id = sana) =>
  actions.recordCredit(db, { entry_id: crypto.randomUUID(), customer_id, amount_millimes, label: 'حليب', overLimitAccepted: true });
const balance = async (db: ShopDb) => balanceOf(await db.entry.toArray());
const sync = (db: ShopDb, remote: Remote = owner.remote) => syncOnce(db, remote);
const waiting = async (db: ShopDb) => {
  let found = 0;
  for await (const group of unsent(db)) found += Object.values(group).flat().length;
  // The number on the screen must say the same.
  expect(await countUnsent(db)).toBe(found);
  return found;
};

/** A phone that signs in to the same account and receives everything. */
async function secondPhone(): Promise<ShopDb> {
  const db = newPhone();
  expect(await sync(db)).toEqual({ kind: 'done' });
  return db;
}

beforeEach(async () => {
  owner = await newOwner();
  phone = newPhone();
  await actions.setUpShop(phone, 'عطرية');
  sana = await actions.addCustomer(phone, { name: 'سناء', phone: '21620123456', limit_millimes: 80000, opening_millimes: 43000 });
});

describe('a new phone', () => {
  it('gets back everything after signing in, exactly', async () => {
    const entry = await credit(phone, 2700);
    await actions.undoEntry(phone, entry.id);
    await actions.recordPayment(phone, { entry_id: crypto.randomUUID(), customer_id: sana, amount_millimes: 3000 });
    await actions.addToBuy(phone, 'حليب');
    await actions.addToBuy(phone, 'سكّر');
    await actions.setBought(phone, 'سكّر', true);
    await sync(phone);
    expect(await waiting(phone)).toBe(0);

    const other = await secondPhone();
    expect(await contents(other)).toEqual(await contents(phone));
    expect(await balance(other)).toBe(40000);
    expect(await waiting(other)).toBe(0);
  });

  it('with only a freshly named shop, takes the account\'s shop instead', async () => {
    await sync(phone);
    const other = newPhone();
    await actions.setUpShop(other, 'اسم آخر');
    expect(await sync(other)).toEqual({ kind: 'done' });
    expect(await contents(other)).toEqual(await contents(phone));
  });

  it('with a new account, is asked for the shop\'s name', async () => {
    const db = newPhone();
    expect(await sync(db)).toEqual({ kind: 'no_shop' });
    await actions.setUpShop(db, 'جديدة');
    expect(await sync(db)).toEqual({ kind: 'done' });
    expect((await owner.remote.pull(0)).shop?.name).toBe('جديدة');
  });

  it('receives a ledger that takes several pages', async () => {
    const created_at = new Date().toISOString();
    const { shop_id } = (await phone.customer.get(sana))!;
    await phone.entry.bulkAdd(Array.from({ length: 4500 }, () => ({
      id: crypto.randomUUID(), shop_id, customer_id: sana, type: 'credit' as const, amount_millimes: 100,
      lines: [{ kind: 'free' as const, label: null, amount_millimes: 100 }], over_limit: false, reverses_entry_id: null, created_at,
    })));
    await sync(phone);
    const other = await secondPhone();
    expect(await other.entry.count()).toBe(4501);
    expect(await balance(other)).toBe(493000);
  });
});

describe('sending twice', () => {
  it('changes nothing', async () => {
    await credit(phone, 2700);
    const everything: Partial<Changes>[] = [];
    for await (const group of unsent(phone)) everything.push(group);
    for (let i = 0; i < 3; i++) for (const group of everything) await owner.remote.push(group);
    const pulled = await owner.remote.pull(0);
    expect([pulled.customer.length, pulled.entry.length]).toEqual([1, 2]);
    expect(balanceOf(pulled.entry)).toBe(45700);
  });

  it('an answer lost on the way is repaired by the next sync', async () => {
    await credit(phone, 2700);
    const lossy: Remote = { ...owner.remote, push: async (changes) => { await owner.remote.push(changes); throw new Error('connection lost'); } };
    for (let i = 0; i < 3; i++) await expect(sync(phone, lossy)).rejects.toThrow('connection lost');
    expect(await waiting(phone)).toBeGreaterThan(0);
    await sync(phone);
    expect(await waiting(phone)).toBe(0);
    expect(await contents(await secondPhone())).toEqual(await contents(phone));
  });

  it('two windows syncing together end the same', async () => {
    await credit(phone, 2700);
    await Promise.allSettled([sync(phone), sync(phone), sync(phone)]);
    await sync(phone);
    expect(balanceOf((await owner.remote.pull(0)).entry)).toBe(45700);
    expect(await waiting(phone)).toBe(0);
  });

  it('a sync with nothing new writes nothing on the phone', async () => {
    await sync(phone);
    await sync(phone);
    let changes = 0;
    phone.onChange = () => { changes += 1; };
    await sync(phone);
    expect(changes).toBe(0);
  });
});

describe('a file restored during a sync', () => {
  const restoreDuring: [string, (restore: () => Promise<void>) => Remote][] = [
    ['while the server is answering', (restore) => ({
      ...owner.remote,
      pull: async (since) => {
        const pulled = await owner.remote.pull(since);
        await restore();
        return pulled;
      },
    })],
    ['just before the phone writes the answer', (restore) => {
      const read = phone.sent.bulkGet.bind(phone.sent);
      vi.spyOn(phone.sent, 'bulkGet').mockImplementationOnce((async (keys: string[]) => {
        const found = await read(keys);
        await restore();
        return found;
      }) as never);
      return owner.remote;
    }],
  ];

  it.each(restoreDuring)('loses nothing: %s', async (_when, remoteDuring) => {
    const file = parseBackup(JSON.stringify(await exportBackup(phone)));
    await credit(phone, 2700);
    // Everything was sent, and the phone has not read anything back yet.
    await sync(phone);
    const restore = vi.fn(() => restoreBackup(phone, file));
    await sync(phone, remoteDuring(restore)).catch(() => undefined);
    expect(restore).toHaveBeenCalledOnce();
    await sync(phone);
    expect(await balance(phone)).toBe(45700);
    expect(await waiting(phone)).toBe(0);
  });
});

describe('two phones of the same shop', () => {
  let other: ShopDb;
  beforeEach(async () => {
    await sync(phone);
    other = await secondPhone();
  });
  const settle = async () => { for (const db of [phone, other, phone, other]) await sync(db); };

  it('add up what each recorded while offline', async () => {
    await credit(phone, 1000);
    await credit(other, 500);
    await settle();
    expect([await balance(phone), await balance(other)]).toEqual([44500, 44500]);
    expect(await contents(other)).toEqual(await contents(phone));
  });

  it('both undo the same entry: it is undone once', async () => {
    const entry = await credit(phone, 2700);
    await settle();
    await actions.undoEntry(phone, entry.id);
    await actions.undoEntry(other, entry.id);
    await settle();
    expect([await balance(phone), await balance(other)]).toEqual([43000, 43000]);
    expect(balanceOf((await owner.remote.pull(0)).entry)).toBe(43000);
    expect([await waiting(phone), await waiting(other)]).toEqual([0, 0]);
  });

  it('the latest edit of a customer wins on both', async () => {
    await actions.updateCustomer(other, sana, { name: 'قديم', phone: null });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await actions.updateCustomer(phone, sana, { name: 'سناء بن علي', phone: null });
    await settle();
    for (const db of [phone, other]) expect((await db.customer.get(sana))?.name).toBe('سناء بن علي');
  });

  it('erased details never come back, whichever phone syncs first', async () => {
    for (const [eraser, editor] of [[phone, other], [other, phone]] as const) {
      const id = await actions.addCustomer(eraser, { name: 'سي منير', phone: '21698000111', limit_millimes: 50000, opening_millimes: null });
      await settle();
      await actions.eraseCustomer(eraser, id);
      await new Promise((resolve) => setTimeout(resolve, 5));
      await actions.updateCustomer(editor, id, { name: 'سي منير 2', phone: '21698000111' });
      await settle();
      const onServer = (await owner.remote.pull(0)).customer.find((c) => c.id === id);
      for (const copy of [onServer, await phone.customer.get(id), await other.customer.get(id)]) {
        expect(copy).toMatchObject({ name: '', phone: null, archived: true });
      }
    }
  });

  it('share the list of what ran out, even when both add the same name', async () => {
    await actions.addToBuy(phone, 'حليب');
    await actions.addToBuy(other, 'حليب');
    await settle();
    const missing = async (db: ShopDb) => listToBuy(await db.to_buy.toArray()).missing.map((t) => t.name);
    expect([await missing(phone), await missing(other)]).toEqual([['حليب'], ['حليب']]);
    await actions.setBought(other, 'حليب', true);
    await settle();
    expect([await missing(phone), await missing(other)]).toEqual([[], []]);
  });
});

describe('when the phone and the account do not match', () => {
  it('two different shops are never mixed, and nothing changes until the owner chooses', async () => {
    await sync(phone);
    const other = newPhone();
    await actions.setUpShop(other, 'حانوت آخر');
    await actions.addCustomer(other, { name: 'وليد', phone: null, limit_millimes: 50000, opening_millimes: 9000 });
    const before = await contents(other);
    expect(await sync(other)).toMatchObject({ kind: 'other_shop', shop: { name: 'عطرية' } });
    expect(await contents(other)).toEqual(before);
    expect((await owner.remote.pull(0)).customer).toHaveLength(1);

    await takeAccountShop(other, owner.remote);
    expect(await sync(other)).toEqual({ kind: 'done' });
    expect(await contents(other)).toEqual(await contents(phone));
  });

  it('a shop saved in one account cannot be sent to another', async () => {
    await sync(phone);
    const someone = await newOwner();
    await expect(sync(phone, someone.remote)).rejects.toMatchObject({ problem: 'not_yours' });
    expect(await balance(phone)).toBe(43000);
    expect(await sync(phone)).toEqual({ kind: 'done' });
  });

  it('restoring an old file of the same shop does not lose what came after it', async () => {
    await sync(phone);
    const file = parseBackup(JSON.stringify(await exportBackup(phone)));
    await credit(phone, 2700);
    await sync(phone);
    await restoreBackup(phone, file);
    expect(await balance(phone)).toBe(43000);
    await sync(phone);
    expect(await balance(phone)).toBe(45700);
  });

  it('a server that lost the shop gets everything again', async () => {
    await sync(phone);
    const fresh = await newOwner();
    // Same phone state as after a sync, but the server answers as if it had never seen the shop.
    const pushed: unknown[] = [];
    const empty: Remote = {
      userId: owner.id,
      pull: async () => fresh.remote.pull(0),
      push: async (changes) => void pushed.push(...Object.values(changes).flat()),
    };
    await sync(phone, empty);
    expect(pushed).toHaveLength(3);
  });
});
