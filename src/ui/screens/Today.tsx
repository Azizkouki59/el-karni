import { dayRange, formatLongDate } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { stockLevel, stockStatus } from '../../domain/stock';
import { dayTotals, productsToBuy } from '../../domain/summary';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { useCustomerRows, useEntriesSince, useNow, useStock } from '../data';
import { Icon, PRODUCT_ICONS } from '../icons';
import { open } from '../navigation';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';

export function Today() {
  const now = useNow();
  const entries = useEntriesSince(now);
  const customers = useCustomerRows();
  const stockData = useStock();
  if (!entries || !customers || !stockData) return null;

  const { credit, payments } = dayTotals(entries, dayRange(now));
  const risky = customers
    .map(({ customer, balance }) => ({ id: customer.id, view: viewCustomer(customer, balance) }))
    .filter(({ view }) => view.use.status !== 'normal');
  const toBuy = productsToBuy(stockData.products, stockData.stock);

  return (
    <Screen tab="today" keepScroll="today" head={{ top: formatLongDate(now), big: S.today.title, sub: S.today.sub }}>
      <UpdateNotice />
      <div className="grid-2">
        <div className="total red">{S.today.credit}<div className="big">{formatMoney(credit)}</div></div>
        <div className="total green">{S.today.payments}<div className="big">{formatMoney(payments)}</div></div>
      </div>
      <h2>{S.today.limits}</h2>
      <div className="card">
        {risky.map(({ id, view }) => (
          <button key={id} type="button" className={`simple-row ${view.tone}`} onClick={() => open({ screen: 'customer', id })}>
            <span>{view.name}</span>
            <span className="tone">{view.note}</span>
          </button>
        ))}
        {risky.length === 0 && <div className="empty">{S.today.noLimits}</div>}
      </div>
      <h2>{S.today.buy}</h2>
      <div className="card">
        {toBuy.map((p) => {
          const status = stockStatus(p, stockLevel(stockData.stock, p.id));
          return (
            <button key={p.id} type="button" className={`simple-row is-${status}`} onClick={() => open({ screen: 'product', id: p.id })}>
              <Icon path={PRODUCT_ICONS[p.icon]} size={26} stroke={1.8} />
              <span>{p.name}</span>
              <span className="status">{S.stock.status[status]}</span>
            </button>
          );
        })}
        {toBuy.length === 0 && <div className="empty">{S.today.noBuy}</div>}
      </div>
    </Screen>
  );
}
