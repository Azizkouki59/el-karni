import { type FormEvent, useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { S } from '../../strings';
import { useToBuy } from '../data';
import { Icon, ICONS } from '../icons';
import { ErrorBox, TextField } from '../parts';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';
import { useAction } from '../useAction';

/** The owner's reminder of what ran out. No prices and no quantities. */
export function Stock() {
  const items = useToBuy();
  const [name, setName] = useState('');
  const { error, run } = useAction();
  if (!items) return null;

  const { missing, bought } = items;
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      await actions.addToBuy(db, name.trim());
      setName('');
    });
  };

  return (
    <Screen
      tab="stock" keepScroll="stock"
      head={{ top: S.nav.stock, big: String(missing.length), unit: S.stock.ranOut(missing.length), sub: S.stock.sub }}
    >
      <UpdateNotice />
      <ErrorBox text={error} />
      <form className="inline-form" onSubmit={add}>
        <TextField label={S.stock.what} value={name} onChange={setName} />
        <button type="submit" className="button solid" disabled={!name.trim()}>{S.stock.add}</button>
      </form>
      <div className="card">
        {missing.map((item) => (
          <label key={item.id} className="check-row">
            <input type="checkbox" checked={false} onChange={() => run(() => actions.setBought(db, item.id, true))} />
            <span>{item.name}</span>
          </label>
        ))}
        {missing.length === 0 && <div className="empty">{S.stock.empty}</div>}
      </div>
      {bought.length > 0 && (
        <>
          <h2>{S.stock.bought}</h2>
          <div className="card">
            {bought.map((item) => (
              <div key={item.id} className="check-row done">
                <label>
                  <input type="checkbox" checked onChange={() => run(() => actions.setBought(db, item.id, false))} />
                  <span>{item.name}</span>
                </label>
                <button type="button" aria-label={S.stock.remove(item.name)} onClick={() => run(() => actions.removeToBuy(db, item.id))}>
                  <Icon path={ICONS.remove} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </Screen>
  );
}
