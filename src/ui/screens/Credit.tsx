import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { balanceOf } from '../../domain/ledger';
import { limitUse } from '../../domain/limit';
import { formatMoney } from '../../domain/money';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { useCustomer } from '../data';
import { Gone } from '../Gone';
import { goBack } from '../navigation';
import { ActionBar, AmountField, ASK_ABOVE, readAmount, TextField } from '../parts';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

export function Credit({ id }: { id: string }) {
  const data = useCustomer(id);
  const [entryId] = useState(() => crypto.randomUUID());
  const [text, setText] = useState('');
  const [label, setLabel] = useState('');
  const { busy, error, run } = useAction();
  if (data === undefined) return null;
  if (data === null) return <Gone />;

  const balance = balanceOf(data.entries);
  const view = viewCustomer(data.customer, balance);
  const amount = readAmount(text, ASK_ABOVE.credit);
  const after = balance + (amount ?? 0);
  const use = limitUse(after, data.customer.limit_millimes);
  const over = !!amount && use.status === 'over';
  const save = () =>
    run(async () => {
      const entry = await actions.recordCredit(db, {
        entry_id: entryId, customer_id: id, amount_millimes: amount!, label: label.trim() || null, overLimitAccepted: over,
      });
      goBack({ text: S.entry.creditSaved, undoEntryId: entry.id });
    });

  const message = error ?? (!amount ? S.credit.write : over ? S.credit.warning(formatMoney(use.excess)) : S.credit.after(formatMoney(after)));
  return (
    <Screen
      back compact head={{ top: S.credit.title(view.name), big: view.balance, unit: S.currency, sub: S.customer.owes }}
      bar={
        <ActionBar
          message={message} isResult={!!amount} tone={error || over ? 'red' : 'blue'} buttonTone={over ? 'red' : 'blue'}
          button={over ? S.credit.saveOver : S.credit.save} disabled={busy || !amount} onPress={save}
        />
      }
    >
      <AmountField label={S.credit.howMuch} value={text} onChange={setText} askAbove={ASK_ABOVE.credit} big autoFocus />
      <TextField label={S.credit.what} optional value={label} onChange={setLabel} />
    </Screen>
  );
}
