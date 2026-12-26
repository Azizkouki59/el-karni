import { type Backup, buildBackup } from '../domain/backup';
import type { Customer, Entry, EntryLine, IconKey, Product, StockMove, ToBuy } from '../domain/types';

/**
 * The invented shop of the design mockup, for development and tests only. Its
 * entries have products with prices, as saved by the first version of the app.
 * It is loaded only behind import.meta.env.DEV, so a production build does not contain it.
 */

const PRODUCTS: [id: string, name: string, price: number, qty: number, min: number, icon: IconKey][] = [
  ['milk', 'حليب', 1350, 24, 12, 'carton'], ['sugar', 'سكّر', 1400, 9, 6, 'bag'], ['coffee', 'قهوة', 4500, 4, 5, 'bag'],
  ['oil', 'زيت', 4200, 11, 6, 'bottle'], ['water', 'ماء', 700, 36, 12, 'bottle'], ['pasta', 'مقرونة', 950, 18, 10, 'bag'],
  ['tomato', 'طماطم', 2450, 3, 6, 'can'], ['harissa', 'هريسة', 1900, 0, 5, 'can'], ['couscous', 'كسكسي', 1250, 14, 8, 'bag'],
  ['semolina', 'سميد', 1100, 10, 8, 'bag'], ['eggs', 'عظم', 1400, 16, 8, 'egg'], ['tea', 'تاي', 2200, 7, 4, 'glass'],
];

type History = [daysAgo: number, what: number | Record<string, number>][];
const LONG_AGO = 30;
/** A number is an old balance when positive and a payment when negative. */
const CUSTOMERS: [id: string, name: string, limit: number, history: History][] = [
  ['c1', 'أم ياسين', 100, [[0, { milk: 2, sugar: 1 }], [1, -20000], [3, { oil: 1, pasta: 2, coffee: 1 }], [LONG_AGO, 48300]]],
  ['c2', 'سي منير', 80, [[0, { coffee: 1, water: 2 }], [LONG_AGO, 68600]]],
  ['c4', 'وليد التاكسيست', 50, [[1, { coffee: 1, water: 1 }], [LONG_AGO, 48000]]],
  ['c6', 'سناء', 70, [[1, { eggs: 1, couscous: 2 }], [LONG_AGO, 27550]]],
  ['c3', 'خالتي زهرة', 60, [[3, -15000], [5, { semolina: 2, harissa: 1 }], [LONG_AGO, 29400]]],
  ['c5', 'عم الطاهر', 120, [[0, -27000], [LONG_AGO, 27000]]],
];

export function mockBackup(now: Date): Backup {
  const shop_id = 'shop';
  const at = (daysAgo: number, order: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 0, 0, 0, 900 - order).toISOString();
  const start = at(LONG_AGO, 800);

  const product: Product[] = PRODUCTS.map(([id, name, price_millimes, , min_qty, icon], i) => ({
    id, shop_id, name, icon, price_millimes, min_qty, needs_count: false, archived: false, created_at: at(LONG_AGO, 100 - i), updated_at: start,
  }));
  const stock_move: StockMove[] = PRODUCTS.map(([id, , , qty]) => ({
    id: `stock-${id}`, shop_id, product_id: id, delta: qty, reason: 'adjust', entry_id: null, created_at: start,
  }));
  const customer: Customer[] = CUSTOMERS.map(([id, name, limit]) => ({
    id, shop_id, name, phone: null, limit_millimes: limit * 1000, archived: false, created_at: start, updated_at: start,
  }));
  const entry: Entry[] = CUSTOMERS.flatMap(([customer_id, , , history], c) =>
    history.map(([daysAgo, what], i): Entry => {
      const lines: EntryLine[] = typeof what === 'number' ? [] : Object.entries(what).map(([product_id, qty]) => {
        const [, name, price] = PRODUCTS.find(([id]) => id === product_id)!;
        return { kind: 'product', product_id, name, qty, unit_price_millimes: price };
      });
      const amount = typeof what === 'number' ? what : lines.reduce((sum, l) => sum + (l.kind === 'product' ? l.qty * l.unit_price_millimes : 0), 0);
      return {
        id: `${customer_id}-${i}`, shop_id, customer_id, type: typeof what !== 'number' ? 'credit' : what < 0 ? 'payment' : 'opening',
        amount_millimes: amount, lines, over_limit: false, reverses_entry_id: null, created_at: at(daysAgo, c * 10 + i),
      };
    }),
  );
  const to_buy: ToBuy[] = ['هريسة', 'قهوة', 'طماطم'].map((name, i) => ({ id: `buy-${i}`, shop_id, name, bought_at: null, removed: false, created_at: at(1, 10 - i), updated_at: at(1, 10 - i) }));
  return buildBackup({ shop: [{ id: shop_id, name: 'عطرية عم صالح', created_at: start, updated_at: start }], customer, entry, to_buy, product, stock_move }, now.toISOString());
}
