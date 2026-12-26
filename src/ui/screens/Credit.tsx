import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { balanceOf } from '../../domain/ledger';
import { limitUse } from '../../domain/limit';
import { formatMoney } from '../../domain/money';
import { stockLevel } from '../../domain/stock';
import type { FreeLine } from '../../domain/types';
import { S } from '../../strings';
import { customerName } from '../customerView';
import { useCustomer, useStock } from '../data';
import { Gone } from '../Gone';
import { Icon, ICONS, PRODUCT_ICONS } from '../icons';
import { goBack } from '../navigation';
import { ActionBar, AmountField, ASK_ABOVE, readAmount, Sheet, TextField } from '../parts';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

type FreeAmount = Omit<FreeLine, 'kind'>;

export function Credit({ id }: { id: string }) {
  const data = useCustomer(id);
  const stockData = useStock();
  const [entryId] = useState(() => crypto.randomUUID());
  const [cart, setCart] = useState<ReadonlyMap<string, number>>(new Map());
  const [free, setFree] = useState<readonly FreeAmount[]>([]);
  const [adding, setAdding] = useState(false);
  const { busy, error, run } = useAction();
  if (data === undefined || !stockData) return null;
  if (data === null) return <Gone />;

  const { customer, entries } = data;
  const products = stockData.products.filter((p) => !p.archived);
  const change = (productId: string, by: number) =>
    setCart((old) => new Map(old).set(productId, Math.max(0, (old.get(productId) ?? 0) + by)));

  const freeTotal = free.reduce((sum, item) => sum + item.amount_millimes, 0);
  const total = products.reduce((sum, p) => sum + (cart.get(p.id) ?? 0) * p.price_millimes, freeTotal);
  const after = balanceOf(entries) + total;
  const use = limitUse(after, customer.limit_millimes);
  const over = total > 0 && use.status === 'over';

  const save = () =>
    run(async () => {
      const chosen = products.flatMap((p) => ((cart.get(p.id) ?? 0) > 0 ? [{ product_id: p.id, qty: cart.get(p.id)! }] : []));
      const entry = await actions.recordCredit(db, {
        entry_id: entryId, customer_id: id, products: chosen, free: [...free], overLimitAccepted: over,
      });
      goBack({ text: chosen.length > 0 ? S.entry.creditSaved : S.entry.freeCreditSaved, undoEntryId: entry.id });
    });

  const message = error ?? (total === 0 ? S.credit.choose : over ? S.credit.warning(formatMoney(use.excess)) : S.credit.after(formatMoney(after)));
  return (
    <Screen
      back head={{ top: S.credit.title(customerName(customer)), big: formatMoney(total), unit: S.currency, sub: S.credit.sub }}
      bar={
        <ActionBar
          message={message} tone={error || over ? 'red' : 'blue'} buttonTone={over ? 'red' : 'blue'}
          button={over ? S.credit.saveOver : S.credit.save} disabled={busy || total === 0} onPress={save}
        />
      }
    >
      <div className="grid-3">
        <Tile
          name={S.credit.other} price={free.length > 0 ? formatMoney(freeTotal) : S.credit.otherHint} icon={ICONS.plus} count={free.length} className="other"
          onAdd={() => setAdding(true)} onRemove={() => setFree((old) => old.slice(0, -1))}
        />
        {products.map((p) => (
          <Tile
            key={p.id} name={p.name} price={formatMoney(p.price_millimes)} icon={PRODUCT_ICONS[p.icon]} count={cart.get(p.id) ?? 0}
            isOut={stockLevel(stockData.stock, p.id).qty <= 0} onAdd={() => change(p.id, 1)} onRemove={() => change(p.id, -1)}
          />
        ))}
      </div>
      {adding && <FreeAmountSheet onClose={() => setAdding(false)} onAdd={(item) => { setFree((old) => [...old, item]); setAdding(false); }} />}
    </Screen>
  );
}

function Tile(props: {
  name: string;
  price: string;
  icon: string;
  count: number;
  isOut?: boolean;
  className?: string;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const { name, price, icon, count, isOut = false, className = '', onAdd, onRemove } = props;
  return (
    <div className={`tile ${className} ${count > 0 ? 'chosen' : ''} ${isOut ? 'out' : ''}`}>
      <button type="button" className="tile-button" onClick={onAdd}>
        <Icon path={icon} size={34} stroke={1.7} />
        <span className="name">{name}</span>
        <span className="price">{price}{isOut && <> · <b>{S.credit.out}</b></>}</span>
      </button>
      {count > 0 && (
        <button type="button" className="tile-count" aria-label={S.credit.minusOne(name)} onClick={onRemove}>×{count}</button>
      )}
    </div>
  );
}

function FreeAmountSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (item: FreeAmount) => void }) {
  const [text, setText] = useState('');
  const [label, setLabel] = useState('');
  const amount = readAmount(text, ASK_ABOVE.item);
  const add = () => {
    if (amount) onAdd({ amount_millimes: amount, label: label.trim() || null });
  };
  return (
    <Sheet title={S.credit.other} onClose={onClose} onSubmit={add}>
      <AmountField label={S.credit.otherAmount} value={text} onChange={setText} askAbove={ASK_ABOVE.item} big autoFocus />
      <TextField label={S.credit.otherLabel} value={label} onChange={setLabel} />
      <button type="submit" className="bar-button blue" disabled={!amount}>{S.credit.otherAdd}</button>
    </Sheet>
  );
}
