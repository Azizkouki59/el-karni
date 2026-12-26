import { dayRange, formatLongDate } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { dayTotals } from '../../domain/summary';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { useCustomerRows, useEntriesSince, useNow, useToBuy } from '../data';
import { Icon, itemIcon } from '../icons';
import { open, openTab } from '../navigation';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';

export function Today() {
  const now = useNow();
  const entries = useEntriesSince(now);
  const customers = useCustomerRows();
  const toBuy = useToBuy();
  if (!entries || !customers || !toBuy) return null;

  const { credit, payments } = dayTotals(entries, dayRange(now));
  const risky = customers
    .map(({ customer, balance }) => ({ id: customer.id, view: viewCustomer(customer, balance) }))
    .filter(({ view }) => view.use.status !== 'normal');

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
        {toBuy.missing.map((item) => (
          <button key={item.id} type="button" className="simple-row" onClick={() => openTab({ screen: 'stock' })}>
            <Icon path={itemIcon(item.name)} size={26} stroke={1.8} />
            <span>{item.name}</span>
          </button>
        ))}
        {toBuy.missing.length === 0 && <div className="empty">{S.stock.empty}</div>}
      </div>
    </Screen>
  );
}
