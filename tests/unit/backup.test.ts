import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../../src/db/actions';
import { exportBackup, restoreBackup } from '../../src/db/backup-store';
import { ShopDb } from '../../src/db/db';
import { mockBackup } from '../../src/dev/mock-data';
import { BackupError, parseBackup, type Backup } from '../../src/domain/backup';

let db: ShopDb;
let count = 0;
beforeEach(async () => {
  db = new ShopDb(`backup-${++count}`);
  await actions.setUpShop(db, 'عطرية');
  const customer_id = await actions.addCustomer(db, { name: 'أم ياسين', phone: '21620123456', limit_millimes: 100000, opening_millimes: 48300 });
  const entry = await actions.recordCredit(db, { entry_id: crypto.randomUUID(), customer_id, amount_millimes: 2700, label: 'حليب', overLimitAccepted: false });
  await actions.addToBuy(db, 'هريسة');
  await actions.undoEntry(db, entry.id);
  await actions.recordPayment(db, { entry_id: crypto.randomUUID(), customer_id, amount_millimes: 20000 });
});
afterEach(() => db.delete());

const everything = async (source: ShopDb) => ({
  shop: await source.shop.toArray(), customer: await source.customer.toArray(), entry: await source.entry.toArray(),
  to_buy: await source.to_buy.toArray(),
  product: await source.product.toArray(), stock_move: await source.stock_move.toArray(),
});
function refusal(text: string): string {
  try { parseBackup(text); } catch (e) { if (e instanceof BackupError) return e.code; throw e; }
  return 'accepted';
}

describe('backup', () => {
  it('restores exactly the same data on an empty phone', async () => {
    const before = await everything(db);
    const text = JSON.stringify(await exportBackup(db));
    const phone = new ShopDb(`new-phone-${count}`);
    await restoreBackup(phone, parseBackup(text));
    expect(await everything(phone)).toEqual(before);
    await phone.delete();
  });

  it('replaces what was there', async () => {
    const text = JSON.stringify(await exportBackup(db));
    const before = await everything(db);
    await actions.addCustomer(db, { name: 'زايد', phone: null, limit_millimes: 50000, opening_millimes: 1000 });
    await restoreBackup(db, parseBackup(text));
    expect(await everything(db)).toEqual(before);
  });

  it('keeps the current data when writing fails half way', async () => {
    const backup = parseBackup(JSON.stringify(await exportBackup(db)));
    const before = await everything(db);
    db.to_buy.hook('creating', () => { throw new Error('disk full'); });
    await expect(restoreBackup(db, backup)).rejects.toThrow();
    expect(await everything(db)).toEqual(before);
  });

  it('refuses files that are not a complete, coherent backup', async () => {
    const good = await exportBackup(db);
    const text = JSON.stringify(good);
    const changed = (edit: (b: Backup) => void) => { const copy = structuredClone(good); edit(copy); return JSON.stringify(copy); };
    expect(refusal(text)).toBe('accepted');
    expect(refusal('hello')).toBe('not_a_backup');
    expect(refusal('{"a":1}')).toBe('not_a_backup');
    expect(refusal('null')).toBe('not_a_backup');
    expect(refusal(text.slice(0, -40))).toBe('not_a_backup');
    expect(refusal(changed((b) => { (b as { version: number }).version = 99; }))).toBe('newer_version');
    expect(refusal(changed((b) => { b.data.entry[0]!.amount_millimes = 0.5; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.entry.push(b.data.entry[0]!); }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.customer = []; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.to_buy[0]!.shop_id = 'other'; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.shop = []; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.entry.find((e) => e.type === 'payment')!.amount_millimes = -99000; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.entry.find((e) => e.type === 'credit')!.amount_millimes += 1; }))).toBe('damaged');
    expect(refusal(changed((b) => { b.data.entry.splice(b.data.entry.findIndex((e) => e.type === 'credit'), 1); }))).toBe('damaged');
  });

  it('reads a backup from the first version, products included', () => {
    const { to_buy: _, ...data } = mockBackup(new Date()).data;
    const first = { ...mockBackup(new Date()), version: 1, data };
    const backup = parseBackup(JSON.stringify(first));
    expect(backup.data.to_buy).toEqual([]);
    expect(backup.data.product).toHaveLength(12);
    const orphan = structuredClone(first);
    orphan.data.product = [];
    expect(refusal(JSON.stringify(orphan))).toBe('damaged');
  });

  it('reads a backup from the second version', () => {
    const file = JSON.parse(JSON.stringify(mockBackup(new Date())));
    file.version = 2;
    for (const row of [...file.data.shop, ...file.data.to_buy]) { delete row.updated_at; delete row.removed; }
    const { data } = parseBackup(JSON.stringify(file));
    expect(data.shop[0]!.updated_at).toBe(data.shop[0]!.created_at);
    expect(data.to_buy).toMatchObject([{ removed: false }, { removed: false }, { removed: false }]);
  });
});
