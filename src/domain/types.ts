/** Integer number of millimes: 1 dinar = 1000. Never a fraction. */
export type Millimes = number;

/** UTC time as an ISO 8601 string, so records sort by time as plain text. */
export type IsoTime = string;

export interface Shop {
  id: string;
  name: string;
  created_at: IsoTime;
  updated_at: IsoTime;
}

export interface Customer {
  id: string;
  shop_id: string;
  /** Empty once the personal details have been erased. */
  name: string;
  phone: string | null;
  limit_millimes: Millimes;
  archived: boolean;
  created_at: IsoTime;
  updated_at: IsoTime;
}

/** Only in entries saved by the first version. */
export interface ProductLine {
  kind: 'product';
  product_id: string;
  name: string;
  qty: number;
  unit_price_millimes: Millimes;
}

/** What every new credit is made of: an amount, and what it was for if the owner wrote it. */
export interface FreeLine {
  kind: 'free';
  label: string | null;
  amount_millimes: Millimes;
}

export type EntryLine = ProductLine | FreeLine;

export type EntryType = 'credit' | 'payment' | 'opening' | 'reversal';

/** A ledger entry. Entries are only ever added: never edited, never deleted. */
export interface Entry {
  id: string;
  shop_id: string;
  customer_id: string;
  type: EntryType;
  /** Signed: positive adds to what the customer owes. */
  amount_millimes: Millimes;
  lines: EntryLine[];
  /** The owner saw the limit warning and continued. */
  over_limit: boolean;
  reverses_entry_id: string | null;
  created_at: IsoTime;
}

/** Something that ran out, kept so the owner remembers to buy it. */
export interface ToBuy {
  id: string;
  shop_id: string;
  name: string;
  /** null while it is still missing. Bought items stay, to be marked again with one tap. */
  bought_at: IsoTime | null;
  /** Taken off the list by the owner. Kept, so that other phones learn of it. */
  removed: boolean;
  created_at: IsoTime;
  updated_at: IsoTime;
}

// The first version tracked products, prices and quantities. Nothing writes these records
// any more. They are kept so that no phone loses data and old entries still read well.

export type IconKey = 'carton' | 'bottle' | 'bag' | 'can' | 'egg' | 'glass';

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  icon: IconKey;
  price_millimes: Millimes;
  min_qty: number;
  /** The recorded stock is known to be wrong or was never counted. */
  needs_count: boolean;
  archived: boolean;
  created_at: IsoTime;
  updated_at: IsoTime;
}

export type StockReason = 'credit' | 'restock' | 'adjust' | 'reversal';

export interface StockMove {
  id: string;
  shop_id: string;
  product_id: string;
  delta: number;
  reason: StockReason;
  entry_id: string | null;
  created_at: IsoTime;
}
