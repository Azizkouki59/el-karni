import { useState } from 'react';
import { daysAgo } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import type { Shop } from '../../domain/types';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { type CustomerRow, useCustomerRows, useLastExport, useNow } from '../data';
import { Icon, ICONS } from '../icons';
import { open } from '../navigation';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';

const BACKUP_EVERY_DAYS = 7;

export function Customers({ shop }: { shop: Shop }) {
  const rows = useCustomerRows();
  const [search, setSearch] = useState('');
  if (!rows) return null;

  const owing = rows.filter((row) => row.balance > 0);
  const found = rows.filter((row) => row.customer.name.includes(search.trim()));
  return (
    <Screen
      tab="customers" keepScroll="customers"
      head={{
        top: shop.name,
        big: formatMoney(owing.reduce((sum, row) => sum + row.balance, 0)),
        unit: S.currency,
        sub: S.customers.owed(owing.length),
      }}
      actions={
        <button type="button" className="head-button quiet" aria-label={S.customers.settings} onClick={() => open({ screen: 'settings' })}>
          <Icon path={ICONS.settings} />
        </button>
      }
    >
      <UpdateNotice />
      <BackupReminder />
      <div className="search-row">
        <input type="search" aria-label={S.customers.search} placeholder={S.customers.search} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" className="button yellow" onClick={() => open({ screen: 'new-customer' })}>{S.customers.add}</button>
      </div>
      <div className="card">
        {found.map((row) => <Row key={row.customer.id} {...row} />)}
        {found.length === 0 && <div className="empty">{rows.length === 0 ? S.customers.empty : S.customers.notFound}</div>}
      </div>
    </Screen>
  );
}

function Row({ customer, balance }: CustomerRow) {
  const view = viewCustomer(customer, balance);
  return (
    <button type="button" className={`customer-row ${view.tone}`} onClick={() => open({ screen: 'customer', id: customer.id })}>
      <svg className="star" aria-hidden="true" width="48" height="48" viewBox="0 0 48 48">
        <g>
          <rect x="8" y="8" width="32" height="32" />
          <rect x="8" y="8" width="32" height="32" transform="rotate(45 24 24)" />
        </g>
        <text x="24" y="31" textAnchor="middle">{view.letter}</text>
      </svg>
      <span className="who">
        <span className="name">{view.name}</span>
        <span className="meter"><span style={{ width: `${view.use.percent}%` }} /></span>
      </span>
      <span className="owes tone">
        <span className="big">{view.balance}</span>
        <span className="note">{view.note}</span>
      </span>
    </button>
  );
}

/** The ledger is only on this phone, so an old backup is worth a reminder. */
function BackupReminder() {
  const lastExport = useLastExport();
  const now = useNow();
  if (!lastExport) return null;
  const { at, firstEntryAt } = lastExport;
  const due = at ? daysAgo(at, now) >= BACKUP_EVERY_DAYS : firstEntryAt !== null && daysAgo(firstEntryAt, now) >= 1;
  if (!due) return null;
  return (
    <div className="notice update">
      <span>{S.customers.backupDue}</span>
      <button type="button" onClick={() => open({ screen: 'settings' })}>{S.customers.backupNow}</button>
    </div>
  );
}
