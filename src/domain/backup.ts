import { linesTotal } from './ledger';
import type { Customer, Entry, EntryLine, IsoTime, Product, Shop, StockMove, ToBuy } from './types';

export const BACKUP_VERSION = 3;
const BACKUP_FORMAT = 'shop-ledger-backup';

export interface BackupData {
  shop: Shop[];
  customer: Customer[];
  entry: Entry[];
  to_buy: ToBuy[];
  product: Product[];
  stock_move: StockMove[];
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exported_at: IsoTime;
  data: BackupData;
}

export type BackupErrorCode = 'not_a_backup' | 'newer_version' | 'damaged';

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) {
    super(code);
    this.name = 'BackupError';
  }
}

export function buildBackup(data: BackupData, exported_at: IsoTime): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at, data };
}

/** Reads a backup file and checks all of it, so that a bad file never replaces good data. */
export function parseBackup(text: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError('not_a_backup');
  }
  if (!isRecord(file) || file.format !== BACKUP_FORMAT || !Number.isInteger(file.version)) throw new BackupError('not_a_backup');
  if ((file.version as number) > BACKUP_VERSION) throw new BackupError('newer_version');
  if (isRecord(file.data)) completeOldFile(file.data, file.version as number);
  if (!isTime(file.exported_at) || !isData(file.data) || !isCoherent(file.data)) throw new BackupError('damaged');
  return file as unknown as Backup;
}

/** Adds what files from earlier versions did not have yet. */
function completeOldFile(data: Unknown, version: number): void {
  if (version < 2) data.to_buy = [];
  if (version >= 3) return;
  const rows = (table: unknown) => (Array.isArray(table) ? table.filter(isRecord) : []);
  for (const shop of rows(data.shop)) shop.updated_at = shop.created_at;
  for (const item of rows(data.to_buy)) Object.assign(item, { updated_at: item.bought_at ?? item.created_at, removed: false });
}

type Unknown = Record<string, unknown>;
const isRecord = (v: unknown): v is Unknown => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isTextOrNull = (v: unknown) => v === null || isText(v);
const isBool = (v: unknown) => typeof v === 'boolean';
const isInt = (v: unknown): v is number => Number.isSafeInteger(v);
const isCount = (v: unknown) => isInt(v) && v >= 0;
const isPositive = (v: unknown) => isInt(v) && v > 0;
const isTime = (v: unknown) => isText(v) && !Number.isNaN(Date.parse(v));
const isOneOf = (...options: string[]) => (v: unknown) => isText(v) && options.includes(v);
const isListOf = (check: (row: Unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every((row) => isRecord(row) && check(row));

const isLine = (l: Unknown) =>
  l.kind === 'product'
    ? isText(l.product_id) && isText(l.name) && isPositive(l.qty) && isPositive(l.unit_price_millimes)
    : l.kind === 'free' && isTextOrNull(l.label) && isPositive(l.amount_millimes);

const isShop = (s: Unknown) => isText(s.id) && isText(s.name) && isTime(s.created_at) && isTime(s.updated_at);
const isCustomer = (c: Unknown) =>
  isText(c.id) && isText(c.shop_id) && isText(c.name) && isTextOrNull(c.phone) && isCount(c.limit_millimes) &&
  isBool(c.archived) && isTime(c.created_at) && isTime(c.updated_at);
const isEntry = (e: Unknown) =>
  isText(e.id) && isText(e.shop_id) && isText(e.customer_id) && isOneOf('credit', 'payment', 'opening', 'reversal')(e.type) &&
  isInt(e.amount_millimes) && isListOf(isLine)(e.lines) && isBool(e.over_limit) && isTextOrNull(e.reverses_entry_id) && isTime(e.created_at);
const isToBuy = (t: Unknown) =>
  isText(t.id) && isText(t.shop_id) && isText(t.name) && (t.bought_at === null || isTime(t.bought_at)) &&
  isBool(t.removed) && isTime(t.created_at) && isTime(t.updated_at);
const isProduct = (p: Unknown) =>
  isText(p.id) && isText(p.shop_id) && isText(p.name) && isOneOf('carton', 'bottle', 'bag', 'can', 'egg', 'glass')(p.icon) &&
  isPositive(p.price_millimes) && isCount(p.min_qty) && isBool(p.needs_count) && isBool(p.archived) &&
  isTime(p.created_at) && isTime(p.updated_at);
const isMove = (m: Unknown) =>
  isText(m.id) && isText(m.shop_id) && isText(m.product_id) && isInt(m.delta) &&
  isOneOf('credit', 'restock', 'adjust', 'reversal')(m.reason) && isTextOrNull(m.entry_id) && isTime(m.created_at);

function isData(data: unknown): data is BackupData {
  return (
    isRecord(data) && isListOf(isShop)(data.shop) && isListOf(isCustomer)(data.customer) && isListOf(isEntry)(data.entry) &&
    isListOf(isToBuy)(data.to_buy) && isListOf(isProduct)(data.product) && isListOf(isMove)(data.stock_move)
  );
}

/** The records agree with each other and with the rules of the ledger. */
function isCoherent(data: BackupData): boolean {
  const { shop, customer, entry, to_buy, product, stock_move } = data;
  if (shop.length !== 1) return false;
  const shopId = shop[0]!.id;
  const tables = [customer, entry, to_buy, product, stock_move];
  if (!tables.every((rows) => rows.every((row) => row.shop_id === shopId))) return false;
  if (!tables.every((rows) => new Set(rows.map((row) => row.id)).size === rows.length)) return false;

  const customers = new Set(customer.map((c) => c.id));
  const products = new Set(product.map((p) => p.id));
  const entries = new Map(entry.map((e) => [e.id, e]));
  const reversed = entry.flatMap((e) => e.reverses_entry_id ?? []);
  if (new Set(reversed).size !== reversed.length) return false;

  const knownProduct = (line: EntryLine) => line.kind === 'free' || products.has(line.product_id);
  const isRight = (e: Entry): boolean => {
    if (!customers.has(e.customer_id) || !e.lines.every(knownProduct)) return false;
    if (e.type === 'reversal') {
      const original = e.reverses_entry_id === null ? undefined : entries.get(e.reverses_entry_id);
      return original !== undefined && original.type !== 'reversal' && original.customer_id === e.customer_id &&
        original.amount_millimes === -e.amount_millimes;
    }
    if (e.reverses_entry_id !== null) return false;
    if (e.type === 'payment') return e.amount_millimes < 0;
    return e.amount_millimes > 0 && (e.type === 'opening' || linesTotal(e.lines) === e.amount_millimes);
  };
  if (!entry.every(isRight)) return false;
  if (!stock_move.every((m) => products.has(m.product_id) && (m.entry_id === null || entries.has(m.entry_id)))) return false;
  return noneBelowZero(entry, (e) => e.customer_id, (e) => e.amount_millimes) && noneBelowZero(stock_move, (m) => m.product_id, (m) => m.delta);
}

function noneBelowZero<T>(rows: T[], key: (row: T) => string, value: (row: T) => number): boolean {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(key(row), (totals.get(key(row)) ?? 0) + value(row));
  return [...totals.values()].every((total) => total >= 0);
}
