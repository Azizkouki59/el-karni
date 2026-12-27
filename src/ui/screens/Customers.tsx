import { useState } from 'react';
import { useAccount } from '../../sync/account';
import { daysAgo } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import type { Shop } from '../../domain/types';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { type CustomerRow, useCustomerRows, useLastCopy, useNow } from '../data';
import { Icon, ICONS } from '../icons';
import { open } from '../navigation';
import { Star } from '../parts';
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
      <AccountNotice />
      <BackupReminder />
      {rows.length === 0 ? <FirstCustomer /> : (
        <>
          <div className="search-row">
            <div className="search">
              <input type="search" aria-label={S.customers.search} placeholder={S.customers.search} value={search} onChange={(e) => setSearch(e.target.value)} />
              {search && (
                <button type="button" aria-label={S.customers.clearSearch} onClick={() => setSearch('')}><Icon path={ICONS.remove} size={20} /></button>
              )}
            </div>
            <button type="button" className="button yellow raised" onClick={() => open({ screen: 'new-customer' })}>{S.customers.add}</button>
          </div>
          <div className="card">
            {found.map((row) => <Row key={row.customer.id} {...row} />)}
            {found.length === 0 && <div className="empty">{S.customers.notFound}</div>}
          </div>
        </>
      )}
    </Screen>
  );
}

function FirstCustomer() {
  return (
    <div className="first">
      <h2>{S.customers.empty}</h2>
      <span className="hint">{S.customers.emptyHelp}</span>
      <button type="button" className="bar-button blue raised" onClick={() => open({ screen: 'new-customer' })}>{S.customers.addFirst}</button>
    </div>
  );
}

function Row({ customer, balance }: CustomerRow) {
  const view = viewCustomer(customer, balance);
  return (
    <button type="button" className={`customer-row ${view.tone}`} onClick={() => open({ screen: 'customer', id: customer.id })}>
      <Star letter={view.letter} />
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

/** While the ledger is only on this phone, an old backup is worth a reminder. */
function BackupReminder() {
  const lastCopy = useLastCopy();
  const account = useAccount();
  const now = useNow();
  if (!lastCopy) return null;
  const { at, firstEntryAt } = lastCopy;
  const due = at ? daysAgo(at, now) >= BACKUP_EVERY_DAYS : firstEntryAt !== null && daysAgo(firstEntryAt, now) >= 1;
  if (!due) return null;
  const offerAccount = account.status === 'signed_out' && account.reason === 'never';
  return (
    <div className="notice update">
      <span>{offerAccount ? S.customers.accountDue : S.customers.backupDue}</span>
      <button type="button" onClick={() => open({ screen: offerAccount ? 'account' : 'settings' })}>{offerAccount ? S.customers.accountNow : S.customers.backupNow}</button>
    </div>
  );
}

/** Without this, an owner who was signed out would believe the account still keeps the ledger. */
function AccountNotice() {
  const account = useAccount();
  if (account.status !== 'signed_out' || account.reason !== 'expired') return null;
  return (
    <div className="notice update">
      <span>{S.account.expired}</span>
      <button type="button" onClick={() => open({ screen: 'account' })}>{S.account.signInAgain}</button>
    </div>
  );
}
