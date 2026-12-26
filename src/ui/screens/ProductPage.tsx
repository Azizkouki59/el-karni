import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { formatMoney } from '../../domain/money';
import { stockLevel, stockStatus } from '../../domain/stock';
import type { IconKey, Product } from '../../domain/types';
import { S } from '../../strings';
import { useStock } from '../data';
import { Gone } from '../Gone';
import { Icon, PRODUCT_ICONS } from '../icons';
import { goBack } from '../navigation';
import { ActionBar, AmountField, ASK_ABOVE, readAmount, TextField } from '../parts';
import { readCount } from '../readCount';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const DEFAULT_MINIMUM = '5';

export function ProductPage({ id }: { id: string | null }) {
  const data = useStock();
  if (!data) return null;
  if (id === null) return <ProductForm product={null} />;
  const product = data.products.find((p) => p.id === id);
  return product ? <ProductForm key={id} product={product} level={stockLevel(data.stock, id)} /> : <Gone />;
}

function ProductForm({ product, level = { qty: 0, counted: false } }: { product: Product | null; level?: ReturnType<typeof stockLevel> }) {
  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(product ? formatMoney(product.price_millimes) : '');
  const [min, setMin] = useState(product ? String(product.min_qty) : DEFAULT_MINIMUM);
  const [icon, setIcon] = useState<IconKey>(product?.icon ?? 'bag');
  const [qty, setQty] = useState('');
  const { busy, error, run } = useAction();

  const price_millimes = readAmount(price, ASK_ABOVE.item);
  const min_qty = readCount(min);
  const firstQty = qty.trim() === '' ? null : readCount(qty);
  const badQty = qty.trim() !== '' && firstQty === null;
  const ready = name.trim() !== '' && !!price_millimes && min_qty !== null && !badQty;

  const save = () =>
    run(async () => {
      const details = { name: name.trim(), icon, price_millimes: price_millimes!, min_qty: min_qty! };
      if (product) await actions.updateProduct(db, product.id, details);
      else await actions.addProduct(db, { ...details, qty: firstQty });
      goBack();
    });

  const message = error ?? (ready ? S.product.priceHint : min_qty === null || badQty ? S.product.bad : S.product.fill);
  return (
    <Screen
      back
      head={
        product
          ? { top: product.name, big: String(level.qty), unit: S.product.inShop, sub: S.stock.status[stockStatus(product, level)] }
          : { top: S.product.newTop, big: S.product.newBig, sub: S.product.newSub }
      }
      bar={<ActionBar message={message} tone={error ? 'red' : 'blue'} buttonTone="blue" button={product ? S.save : S.product.add} disabled={busy || !ready} onPress={save} />}
    >
      {product && (
        <div className="card padded">
          <QuantityForm label={S.product.restock} button={S.product.restockSave} minimum={1} busy={busy} onSave={(n) => run(() => actions.restock(db, product.id, n))} />
          <QuantityForm label={S.product.count} button={S.product.countSave} minimum={0} busy={busy} onSave={(n) => run(() => actions.setCount(db, product.id, n))} />
        </div>
      )}
      <TextField label={S.product.name} value={name} onChange={setName} autoFocus={!product} />
      <div className="grid-2">
        <AmountField label={S.product.price} value={price} onChange={setPrice} askAbove={ASK_ABOVE.item} />
        <TextField label={S.product.min} value={min} onChange={setMin} inputMode="numeric" />
      </div>
      {!product && <TextField label={S.product.qty} value={qty} onChange={setQty} inputMode="numeric" />}
      <div className="field" role="group" aria-label={S.product.icon}>
        {S.product.icon}
        <div className="grid-3">
          {(Object.keys(PRODUCT_ICONS) as IconKey[]).map((key) => (
            <button key={key} type="button" className="choice toggle" aria-label={S.product.icons[key]} aria-pressed={icon === key} onClick={() => setIcon(key)}>
              <Icon path={PRODUCT_ICONS[key]} size={30} stroke={1.8} />
            </button>
          ))}
        </div>
      </div>
      {product && (
        <button type="button" className="button danger" disabled={busy} onClick={() => run(async () => { await actions.setProductArchived(db, product.id, true); goBack(); })}>
          {S.product.archive}
        </button>
      )}
    </Screen>
  );
}

function QuantityForm(props: { label: string; button: string; minimum: number; busy: boolean; onSave: (n: number) => Promise<void> }) {
  const { label, button, minimum, busy, onSave } = props;
  const [text, setText] = useState('');
  const n = readCount(text);
  const valid = n !== null && n >= minimum;
  return (
    <div className="inline-form">
      <TextField label={label} value={text} onChange={setText} inputMode="numeric" />
      <button type="button" className="button solid" disabled={busy || !valid} onClick={async () => { await onSave(n!); setText(''); }}>{button}</button>
    </div>
  );
}
