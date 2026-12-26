import { type Backup, buildBackup } from '../domain/backup';
import type { ShopDb } from './db';

/** Reads every table in one transaction, so the file is a coherent picture. */
export async function exportBackup(db: ShopDb): Promise<Backup> {
  return db.transaction('r', db.dataTables, async () =>
    buildBackup(
      {
        shop: await db.shop.toArray(),
        customer: await db.customer.toArray(),
        entry: await db.entry.toArray(),
        to_buy: await db.to_buy.toArray(),
        product: await db.product.toArray(),
        stock_move: await db.stock_move.toArray(),
      },
      new Date().toISOString(),
    ),
  );
}

/** Replaces everything with a checked backup. If anything fails, nothing changes. */
export async function restoreBackup(db: ShopDb, { data }: Backup): Promise<void> {
  await db.replaceAll(async () => {
    await db.shop.bulkAdd(data.shop);
    await db.customer.bulkAdd(data.customer);
    await db.to_buy.bulkAdd(data.to_buy);
    await db.product.bulkAdd(data.product);
    await db.entry.bulkAdd(data.entry);
    await db.stock_move.bulkAdd(data.stock_move);
  });
}

export async function markExported(db: ShopDb): Promise<void> {
  await db.meta.put({ key: 'last_export_at', value: new Date().toISOString() });
}
