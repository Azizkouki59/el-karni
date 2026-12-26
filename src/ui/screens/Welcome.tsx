import { useState } from 'react';
import { APP_NAME } from '../../config';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { formatMoney } from '../../domain/money';
import { STARTER_PRODUCTS } from '../../domain/starter';
import { requestPersistence } from '../../storage-safety';
import { S } from '../../strings';
import { Icon, PRODUCT_ICONS } from '../icons';
import { ActionBar, AmountField, ASK_ABOVE, ErrorBox, readAmount, TextField } from '../parts';
import { RestoreButton } from '../RestoreButton';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const DEFAULT_MINIMUM = 5;

interface Pick {
  key: string;
  name: string;
  icon: actions.NewProduct['icon'];
  size: string;
  on: boolean;
  price: string;
  /** Added by the owner, so its name is typed too. */
  custom: boolean;
}

const newPick = (): Pick => ({ key: crypto.randomUUID(), name: '', icon: 'bag', size: '', on: true, price: '', custom: true });

/** First run: the shop's name, then a ready list of products and prices to check. */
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
    STARTER_PRODUCTS.map(({ key, icon, price }) => ({
      key, icon, size: S.starter.sizes[key] ?? '', name: S.starter.products[key], on: price !== null, price: price === null ? '' : formatMoney(price), custom: false,
    })),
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
          qty: null,
        })),
      });
      void requestPersistence();
    });

  return (
    <Screen
      head={{ top: S.starter.top, big: S.starter.big, sub: S.starter.sub }}
      bar={
        <ActionBar
          message={problem ?? (chosen.length === 0 ? S.starter.none : S.starter.check)}
          tone={problem ? 'red' : 'blue'} button={S.starter.start} buttonTone="blue" disabled={busy || problem !== null} onPress={start}
        />
      }
    >
      <ErrorBox text={error} />
      <PickList picks={picks.filter((p) => p.size !== '')} onChange={change} />
      <h2>{S.starter.unpriced}</h2>
      <PickList picks={picks.filter((p) => p.size === '')} onChange={change} />
      <button type="button" className="button" onClick={() => setPicks((all) => [...all, newPick()])}>{S.starter.addOther}</button>
    </Screen>
  );
}

function PickList({ picks, onChange }: { picks: Pick[]; onChange: (key: string, part: Partial<Pick>) => void }) {
  return (
    <div className="card">
      {picks.map((p) => (
        <div key={p.key} className={`pick${p.on ? '' : ' off'}${p.custom ? ' custom' : ''}`}>
          <label className="pick-row">
            <input
              type="checkbox" checked={p.on} aria-label={p.name || S.starter.addOther}
              onChange={(e) => onChange(p.key, { on: e.target.checked })}
            />
            <Icon path={PRODUCT_ICONS[p.icon]} size={26} stroke={1.8} />
            {!p.custom && <span>{p.name}{p.size && <small>{p.size}</small>}</span>}
          </label>
          {p.custom && <TextField label={S.starter.name} value={p.name} onChange={(name) => onChange(p.key, { name })} autoFocus />}
          {/* Typing a price is enough to choose the product. */}
          <AmountField
            label={p.custom ? S.product.price : S.starter.priceOf(p.name)} value={p.price} askAbove={ASK_ABOVE.item}
            onChange={(price) => onChange(p.key, { price, on: p.on || price.trim() !== '' })}
          />
        </div>
      ))}
    </div>
  );
}

function problemWith(p: Pick): string | null {
  const name = p.name.trim();
  if (!name) return S.starter.missingName;
  if (!readAmount(p.price, ASK_ABOVE.item)) return S.starter.missingPrice(name);
  return null;
}
