import Dexie, { type EntityTable } from 'dexie';
import type { Customer, Entry, Product, Shop, StockMove, ToBuy } from '../domain/types';

/** Facts about this phone only. Not part of a backup. */
export interface Meta {
  key: 'last_export_at';
  value: string;
}

/** The source of truth. Everything the shop knows is here, on the phone. */
export class ShopDb extends Dexie {
  shop!: EntityTable<Shop, 'id'>;
  customer!: EntityTable<Customer, 'id'>;
  entry!: EntityTable<Entry, 'id'>;
  to_buy!: EntityTable<ToBuy, 'id'>;
  /** From the first version: kept, no longer used. */
  product!: EntityTable<Product, 'id'>;
  stock_move!: EntityTable<StockMove, 'id'>;
  meta!: EntityTable<Meta, 'key'>;

  /** Set only while a backup replaces all the data. */
  private replacing = false;

  constructor(name = 'shop-ledger') {
    // "strict": a saved credit is on the disk before the screen says so.
    // No cache: the screens never show a change that is not saved yet.
    super(name, { chromeTransactionDurability: 'strict', cache: 'disabled' });
    this.version(1).stores({
      shop: 'id',
      customer: 'id',
      // The unique index makes a second reversal of the same entry impossible.
      entry: 'id, customer_id, created_at, &reverses_entry_id',
      product: 'id',
      stock_move: 'id, product_id, entry_id',
      meta: 'key',
    });
    // Adds a table and touches nothing else.
    this.version(2).stores({ to_buy: 'id' });
    for (const table of [this.entry, this.stock_move]) {
      table.hook('updating', () => {
        throw new Error(`${table.name} is append-only`);
      });
      table.hook('deleting', () => {
        if (!this.replacing) throw new Error(`${table.name} is append-only`);
      });
    }
  }

  /** The tables that make up the shop's data, and so a backup. */
  get dataTables() {
    return [this.shop, this.customer, this.entry, this.to_buy, this.product, this.stock_move];
  }

  /** Empties every data table, then runs `fill`, in one transaction: all or nothing. */
  async replaceAll(fill: () => Promise<void>): Promise<void> {
    this.replacing = true;
    try {
      await this.transaction('rw', this.dataTables, async () => {
        for (const table of this.dataTables) await table.clear();
        await fill();
      });
    } finally {
      this.replacing = false;
    }
  }
}
