import Dexie, { type EntityTable, type Transaction } from 'dexie';
import type { Customer, Entry, Product, Shop, StockMove, ToBuy } from '../domain/types';

/** Facts about this phone only. Not part of a backup. */
export interface Meta {
  key:
    | 'last_export_at'
    /** The last time the phone and the account held exactly the same. */
    | 'last_sync_at'
    /** The account the two below are about. */
    | 'sync_user'
    /** The last change number received from the server. */
    | 'sync_cursor';
  value: string;
}

/** A record the server has confirmed, as it was at "updated_at". Empty for an entry, which never changes. */
export interface Sent {
  key: string;
  updated_at: string;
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
  sent!: EntityTable<Sent, 'key'>;

  /** Called after each saved change to the shop's data. */
  onChange: (() => void) | null = null;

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
    // For accounts: what the server confirmed, and the time of each edit.
    this.version(3).stores({ sent: 'key' }).upgrade(async (tx) => {
      await tx.table('shop').toCollection().modify((shop) => { shop.updated_at = shop.created_at; });
      await tx.table('to_buy').toCollection().modify((item) => {
        item.updated_at = item.bought_at ?? item.created_at;
        item.removed = false;
      });
    });
    for (const table of [this.entry, this.stock_move]) {
      table.hook('updating', () => {
        throw new Error(`${table.name} is append-only`);
      });
      table.hook('deleting', () => {
        if (!this.replacing) throw new Error(`${table.name} is append-only`);
      });
    }
    const seen = new WeakSet<Transaction>();
    const announce = (transaction: Transaction) => {
      if (seen.has(transaction)) return;
      seen.add(transaction);
      transaction.on('complete', () => this.onChange?.());
    };
    for (const table of [this.shop, this.customer, this.entry, this.to_buy]) {
      table.hook('creating', (_id, _row, transaction) => announce(transaction));
      if (table !== this.entry) table.hook('updating', (_change, _id, _row, transaction) => announce(transaction));
    }
  }

  /** The tables that make up the shop's data, and so a backup. */
  get dataTables() {
    return [this.shop, this.customer, this.entry, this.to_buy, this.product, this.stock_move];
  }

  /**
   * Empties every data table, then runs `fill`, in one transaction: all or nothing.
   * What the server confirmed was about the old data, so it is forgotten too.
   */
  async replaceAll(fill: () => Promise<void>): Promise<void> {
    this.replacing = true;
    try {
      await this.transaction('rw', [...this.dataTables, this.sent, this.meta], async () => {
        for (const table of [...this.dataTables, this.sent]) await table.clear();
        await this.meta.delete('sync_cursor');
        await fill();
      });
    } finally {
      this.replacing = false;
    }
  }
}
