import { type FormEvent, useRef, useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import type { ToBuy } from '../../domain/types';
import { S } from '../../strings';
import { useToBuy } from '../data';
import { Icon, ICONS, itemIcon } from '../icons';
import { ErrorBox, TextField } from '../parts';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';
import { useAction } from '../useAction';

const COMMON: ReadonlySet<string> = new Set(S.stock.common);

/**
 * The owner's reminder of what ran out. No prices and no quantities: one tap on a name
 * means it ran out, another tap means it was bought.
 */
export function Stock() {
  const items = useToBuy();
  const order = useRef<Map<string, number> | null>(null);
  const [text, setText] = useState('');
  const { error, run } = useAction();
  if (!items) return null;

  const { missing, bought } = items;
  const known = new Map<string, ToBuy>([...missing, ...bought].map((item) => [item.name, item]));
  const names = [...new Set([...known.keys(), ...COMMON])];
  // What is missing comes first, but only when the screen opens. If names moved after each
  // tap, the next tap would land on another one. A name just typed goes last, next to the field.
  order.current ??= new Map(names.map((name, i) => [name, i]));
  const position = (name: string) => order.current?.get(name) ?? names.length;
  names.sort((a, b) => position(a) - position(b));

  const toggle = (name: string) => {
    const item = known.get(name);
    void run(() => (item?.bought_at === null ? actions.setBought(db, name, true) : actions.addToBuy(db, name)));
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = text.trim();
    if (!name) return;
    void run(async () => {
      await actions.addToBuy(db, name);
      setText('');
    });
  };

  return (
    <Screen
      tab="stock" keepScroll="stock"
      head={{ top: S.nav.stock, big: String(missing.length), unit: S.stock.ranOut(missing.length), sub: S.stock.sub }}
    >
      <UpdateNotice />
      <ErrorBox text={error} />
      <div className="grid-3">
        {names.map((name) => {
          const item = known.get(name);
          const isMissing = item?.bought_at === null;
          return (
            <div key={name} className="item">
              <button type="button" className="item-button" aria-pressed={isMissing} onClick={() => toggle(name)}>
                <Icon path={itemIcon(name)} size={30} stroke={1.7} />
                <span>{name}</span>
                {isMissing && <small>{S.stock.out}</small>}
              </button>
              {item && !isMissing && !COMMON.has(name) && (
                <button type="button" className="item-remove" aria-label={S.stock.remove(name)} onClick={() => run(() => actions.removeToBuy(db, name))}>
                  <Icon path={ICONS.remove} size={18} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <form className="inline-form" onSubmit={add}>
        <TextField label={S.stock.other} value={text} onChange={setText} />
        <button type="submit" className="button solid" disabled={!text.trim()}>{S.stock.add}</button>
      </form>
    </Screen>
  );
}
