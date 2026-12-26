import { useRef, useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { stockLevel, type StockStatus, stockStatus } from '../../domain/stock';
import { productsToBuy } from '../../domain/summary';
import type { Product } from '../../domain/types';
import { S } from '../../strings';
import { useStock } from '../data';
import { Icon, PRODUCT_ICONS } from '../icons';
import { open } from '../navigation';
import { ErrorBox } from '../parts';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';
import { useAction } from '../useAction';

const RANK: Record<StockStatus, number> = { needs_count: 0, out: 1, low: 2, ok: 3 };

export function Stock() {
  const data = useStock();
  const order = useRef<Map<string, number> | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const { error, run } = useAction();
  if (!data) return null;

  const { products, stock } = data;
  const active = products.filter((p) => !p.archived);
  const archived = products.filter((p) => p.archived);
  const statusOf = (p: Product) => stockStatus(p, stockLevel(stock, p.id));
  // The order is fixed when the screen opens. If rows moved while the owner taps + or −,
  // the next tap would land on another product.
  order.current ??= new Map([...active].sort((a, b) => RANK[statusOf(a)] - RANK[statusOf(b)]).map((p, i) => [p.id, i]));
  const position = (p: Product) => order.current?.get(p.id) ?? Infinity;
  const sorted = [...active].sort((a, b) => (position(a) === position(b) ? 0 : position(a) - position(b)));

  return (
    <Screen
      tab="stock" keepScroll="stock"
      head={{ top: S.nav.stock, big: String(productsToBuy(products, stock).length), unit: S.stock.toRefill, sub: S.stock.of(active.length) }}
    >
      <UpdateNotice />
      <ErrorBox text={error} />
      {sorted.length > 0 && (
        <div className="card">
          {sorted.map((p) => {
            const { qty } = stockLevel(stock, p.id);
            const status = statusOf(p);
            return (
              <div key={p.id} className={`stock-row is-${status}`}>
                <button type="button" className="stock-open" onClick={() => open({ screen: 'product', id: p.id })}>
                  <span className="stock-icon"><Icon path={PRODUCT_ICONS[p.icon]} size={28} stroke={1.8} /></span>
                  <span>
                    <span className="name">{p.name}</span>
                    <span className="status">{S.stock.status[status]}</span>
                  </span>
                </button>
                <button type="button" className="step small" aria-label={S.stock.minus(p.name)} disabled={qty <= 0} onClick={() => run(() => actions.takeOne(db, p.id))}>−</button>
                <span className="qty">{qty}</span>
                <button type="button" className="step small" aria-label={S.stock.plus(p.name)} onClick={() => run(() => actions.restock(db, p.id, 1))}>+</button>
              </div>
            );
          })}
        </div>
      )}
      <button type="button" className="button" onClick={() => open({ screen: 'product', id: null })}>{S.stock.add}</button>
      {archived.length > 0 && (
        <button type="button" className="link" aria-expanded={showArchived} onClick={() => setShowArchived(!showArchived)}>{S.stock.archived(archived.length)}</button>
      )}
      {showArchived && archived.length > 0 && (
        <div className="card">
          {archived.map((p) => (
            <div key={p.id} className="simple-row">
              <span>{p.name}</span>
              <button type="button" className="link" onClick={() => run(() => actions.setProductArchived(db, p.id, false))}>{S.stock.unarchive}</button>
            </div>
          ))}
        </div>
      )}
    </Screen>
  );
}
