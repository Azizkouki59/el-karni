import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { formatDay, formatTime } from '../../domain/dates';
import { balanceOf, describeLines, lineTotal, reversedIds } from '../../domain/ledger';
import { formatMoney, formatSigned, formatWhole, MILLIMES_PER_DINAR } from '../../domain/money';
import type { Entry, Shop } from '../../domain/types';
import { whatsappLink } from '../../domain/whatsapp';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { useCustomer, useNow } from '../data';
import { Gone } from '../Gone';
import { Icon, ICONS } from '../icons';
import { type Notice, open, showNotice } from '../navigation';
import { ErrorBox, NoticeBox } from '../parts';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const LIMIT_STEP = 10 * MILLIMES_PER_DINAR;
const PAGE = 40;

export function CustomerPage({ id, shop, notice }: { id: string; shop: Shop; notice: Notice | null }) {
  const data = useCustomer(id);
  const now = useNow();
  const [openId, setOpenId] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const { busy, error, run } = useAction();
  if (data === undefined) return null;
  if (data === null) return <Gone />;

  const { customer, entries } = data;
  const balance = balanceOf(entries);
  const view = viewCustomer(customer, balance);
  const undone = reversedIds(entries);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  const undo = (entryId: string) =>
    run(async () => {
      await actions.undoEntry(db, entryId);
      setOpenId(null);
      showNotice({ text: S.entry.undoneNow });
    });
  const changeLimit = (delta: number) => run(() => actions.changeLimit(db, id, delta, LIMIT_STEP));

  return (
    <Screen
      back tab="customers"
      head={{ top: view.name, big: view.balance, unit: S.currency, sub: balance > 0 ? S.customer.owes : S.customer.owesNothing }}
      actions={
        <button type="button" className="head-button quiet" aria-label={S.customer.edit} onClick={() => open({ screen: 'edit-customer', id })}>
          <Icon path={ICONS.edit} />
        </button>
      }
    >
      {notice && <NoticeBox notice={notice} onUndo={undo} />}
      <ErrorBox text={error} />
      <div className="grid-2">
        <button type="button" className="duo red raised" onClick={() => open({ screen: 'credit', id })}>{S.customer.credit}</button>
        <button type="button" className="duo green raised" disabled={balance <= 0} onClick={() => open({ screen: 'payment', id })}>{S.customer.payment}</button>
      </div>

      <div className={`card padded ${view.tone}`}>
        <div className="limit-top">
          <div>
            <div className="hint">{S.customer.limit}</div>
            <div className="big">{formatWhole(customer.limit_millimes)} <small>{S.currency}</small></div>
          </div>
          <div className="limit-buttons">
            <button type="button" className="step" aria-label={S.customer.limitDown} disabled={busy || customer.limit_millimes <= LIMIT_STEP} onClick={() => changeLimit(-LIMIT_STEP)}>−</button>
            <button type="button" className="step" aria-label={S.customer.limitUp} disabled={busy} onClick={() => changeLimit(LIMIT_STEP)}>+</button>
          </div>
        </div>
        <div className="meter thick"><span style={{ width: `${view.use.percent}%` }} /></div>
        <div className={`limit-left ${view.tone === 'clear' ? '' : 'tone'}`}>
          {view.use.status === 'over' ? S.customer.exceeded(formatMoney(view.use.excess)) : S.customer.remaining(formatMoney(view.use.remaining))}
        </div>
      </div>

      {balance > 0 && (
        <a className="button solid" target="_blank" rel="noopener"
          href={whatsappLink(customer.phone, S.customer.reminder(view.name, view.balance, shop.name))}>
          <Icon path={ICONS.chat} size={22} stroke={2.2} />
          {S.customer.whatsapp}
        </a>
      )}

      <div className="card history">
        {entries.slice(0, visible).map((entry) => (
          <EntryItem
            key={entry.id} entry={entry} title={titleOf(entry, byId)} now={now} busy={busy}
            undone={undone.has(entry.id)} expanded={openId === entry.id}
            onToggle={() => setOpenId(openId === entry.id ? null : entry.id)} onUndo={() => undo(entry.id)}
          />
        ))}
        {entries.length === 0 && <div className="empty">{S.customer.noHistory}</div>}
        {entries.length > visible && <button type="button" className="link" onClick={() => setVisible(visible + PAGE)}>{S.customer.more}</button>}
      </div>
    </Screen>
  );
}

/** A credit saved as an amount alone. */
const isUnnamed = ({ lines: [line, second] }: Entry) => !second && line?.kind === 'free' && !line.label;
/** One free line only repeats the title and the amount above it. */
const hasBreakdown = ({ lines }: Entry) => lines.length > 1 || lines[0]?.kind === 'product';

function titleOf(entry: Entry, byId: ReadonlyMap<string, Entry>): string {
  switch (entry.type) {
    case 'credit': return isUnnamed(entry) ? S.entry.credit : describeLines(entry.lines, S.entry.other);
    case 'payment': return S.entry.payment;
    case 'opening': return S.entry.opening;
    case 'reversal': {
      const original = entry.reverses_entry_id ? byId.get(entry.reverses_entry_id) : undefined;
      return S.entry.reversal(original ? titleOf(original, byId) : '');
    }
  }
}

function EntryItem(props: {
  entry: Entry;
  title: string;
  now: Date;
  busy: boolean;
  undone: boolean;
  expanded: boolean;
  onToggle: () => void;
  onUndo: () => void;
}) {
  const { entry, title, now, busy, undone, expanded, onToggle, onUndo } = props;
  const day = formatDay(entry.created_at, now);
  return (
    <div className={`entry ${undone ? 'undone' : ''}`}>
      <button type="button" className="entry-row" aria-expanded={expanded} onClick={onToggle}>
        <span className="what">
          <span>{title}</span>
          <span className="when">{entry.type === 'opening' ? S.dates.before : day}{undone && `، ${S.entry.undone}`}<Icon path={ICONS.down} size={14} stroke={3} /></span>
        </span>
        <span dir="ltr" className={`big ${entry.amount_millimes < 0 ? 'minus' : ''}`}>{formatSigned(entry.amount_millimes)}</span>
      </button>
      {expanded && (
        <div className="entry-details">
          <span className="hint">{day} <bdi>{formatTime(entry.created_at)}</bdi></span>
          {hasBreakdown(entry) && entry.lines.map((line, i) => (
            <span key={i} className="line">
              <span>{line.kind === 'product' ? `${line.name}: ${line.qty} × ${formatMoney(line.unit_price_millimes)}` : line.label ?? S.entry.other}</span>
              <span>{formatMoney(lineTotal(line))}</span>
            </span>
          ))}
          {entry.over_limit && <span className="flag">{S.entry.overLimit}</span>}
          {!undone && entry.type !== 'reversal' && (
            <button type="button" className="button danger" disabled={busy} onClick={onUndo}>{S.entry.undoThis}</button>
          )}
        </div>
      )}
    </div>
  );
}
