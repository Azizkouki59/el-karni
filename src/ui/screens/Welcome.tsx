import { useState } from 'react';
import { APP_NAME } from '../../config';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { STARTER_PRODUCTS } from '../../domain/starter';
import { requestPersistence } from '../../storage-safety';
import { S } from '../../strings';
import { Icon, PRODUCT_ICONS } from '../icons';
import { ActionBar, AmountField, ASK_ABOVE, ErrorBox, readAmount, TextField } from '../parts';
import { readCount } from '../readCount';
import { RestoreButton } from '../RestoreButton';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const DEFAULT_MINIMUM = 5;

interface Pick {
  key: string;
  name: string;
  icon: actions.NewProduct['icon'];
  on: boolean;
  price: string;
  qty: string;
}

/** First run: the shop's name, then the products the owner wants to follow. */
export function Welcome() {
  const [step, setStep] = useState<'name' | 'products'>('name');
  const [shopName, setShopName] = useState('');

  if (step === 'products') return <Starter shopName={shopName.trim()} />;
  return (
    <Screen
      head={{ top: S.welcome.top, big: APP_NAME, sub: S.welcome.sub }}
      bar={
        <ActionBar message={S.welcome.shopHint} button={S.welcome.next} disabled={!shopName.trim()} onPress={() => setStep('products')} />
      }
    >
      <TextField label={S.welcome.shopName} value={shopName} onChange={setShopName} autoFocus />
      <RestoreButton label={S.welcome.haveBackup} />
    </Screen>
  );
}

function Starter({ shopName }: { shopName: string }) {
  const [picks, setPicks] = useState<Pick[]>(() =>
    STARTER_PRODUCTS.map(({ key, icon }) => ({ key, icon, name: S.starter.products[key], on: false, price: '', qty: '' })),
  );
  const { busy, error, run } = useAction();
  const change = (key: string, part: Partial<Pick>) => setPicks((all) => all.map((p) => (p.key === key ? { ...p, ...part } : p)));

  const chosen = picks.filter((p) => p.on);
  const problem = chosen.map(problemWith).find((text) => text !== null) ?? null;

  const start = () =>
    run(async () => {
      await actions.setUpShop(db, {
        name: shopName,
        products: chosen.map((p) => ({
          name: p.name.trim(),
          icon: p.icon,
          price_millimes: readAmount(p.price, ASK_ABOVE.item)!,
          min_qty: DEFAULT_MINIMUM,
          qty: p.qty.trim() === '' ? null : readCount(p.qty),
        })),
      });
      void requestPersistence();
    });

  return (
    <Screen
      head={{ top: S.starter.top, big: S.starter.big, sub: S.starter.sub }}
      bar={
        <ActionBar
          message={problem ?? (chosen.length === 0 ? S.starter.none : S.starter.chosen(chosen.length))}
          tone={problem ? 'red' : 'blue'} button={S.starter.start} buttonTone="blue" disabled={busy || problem !== null} onPress={start}
        />
      }
    >
      <ErrorBox text={error} />
      <div className="card">
        {picks.map((p) => (
          <div key={p.key} className="pick">
            <label className="pick-row">
              <input type="checkbox" checked={p.on} onChange={(e) => change(p.key, { on: e.target.checked })} />
              <Icon path={PRODUCT_ICONS[p.icon]} size={28} stroke={1.8} />
              {p.name || S.starter.addOther}
            </label>
            {p.on && (
              <div className="pick-fields">
                <TextField label={S.starter.name} value={p.name} onChange={(name) => change(p.key, { name })} />
                <AmountField label={S.starter.price} value={p.price} onChange={(price) => change(p.key, { price })} askAbove={ASK_ABOVE.item} />
                <TextField label={S.starter.qty} value={p.qty} onChange={(qty) => change(p.key, { qty })} inputMode="numeric" />
              </div>
            )}
          </div>
        ))}
      </div>
      <button
        type="button" className="button"
        onClick={() => setPicks((all) => [...all, { key: crypto.randomUUID(), name: '', icon: 'bag', on: true, price: '', qty: '' }])}
      >
        {S.starter.addOther}
      </button>
    </Screen>
  );
}

function problemWith(p: Pick): string | null {
  const name = p.name.trim();
  if (!name) return S.starter.missingName;
  if (!readAmount(p.price, ASK_ABOVE.item)) return S.starter.missingPrice(name);
  if (p.qty.trim() !== '' && readCount(p.qty) === null) return S.starter.badQty(name);
  return null;
}
