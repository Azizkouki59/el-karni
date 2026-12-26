import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { balanceOf } from '../../domain/ledger';
import { formatMoney } from '../../domain/money';
import { S } from '../../strings';
import { viewCustomer } from '../customerView';
import { useCustomer } from '../data';
import { Gone } from '../Gone';
import { goBack } from '../navigation';
import { ActionBar, AmountField, ASK_ABOVE, readAmount } from '../parts';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const QUICK_DINARS = ['5', '10', '20'];

export function Payment({ id }: { id: string }) {
  const data = useCustomer(id);
  const [entryId] = useState(() => crypto.randomUUID());
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  if (data === undefined) return null;
  if (data === null) return <Gone />;

  const balance = balanceOf(data.entries);
  const view = viewCustomer(data.customer, balance);
  const amount = readAmount(text, ASK_ABOVE.debt);
  const tooMuch = amount !== null && amount > balance;
  const save = () =>
    run(async () => {
      const entry = await actions.recordPayment(db, { entry_id: entryId, customer_id: id, amount_millimes: amount! });
      goBack({ text: S.entry.paymentSaved, undoEntryId: entry.id });
    });

  return (
    <Screen
      back compact head={{ top: S.payment.title(view.name), big: view.balance, unit: S.currency, sub: S.customer.owes }}
      bar={
        <ActionBar
          message={error ?? (!amount ? S.payment.write : tooMuch ? S.payment.tooMuch : S.payment.left(formatMoney(balance - amount)))}
          tone={error || tooMuch ? 'red' : 'green'} buttonTone="green" button={S.payment.save} disabled={busy || !amount || tooMuch} onPress={save}
        />
      }
    >
      <AmountField label={S.payment.howMuch} value={text} onChange={setText} askAbove={ASK_ABOVE.debt} big />
      <div className="grid-3">
        {QUICK_DINARS.map((dinars) => (
          <button key={dinars} type="button" className="choice" aria-pressed={text === dinars} onClick={() => setText(dinars)}>{S.money(dinars)}</button>
        ))}
      </div>
      <button type="button" className="choice wide" aria-pressed={amount === balance} onClick={() => setText(formatMoney(balance))}>{S.payment.all}</button>
    </Screen>
  );
}
