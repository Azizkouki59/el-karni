import { useState } from 'react';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { activeOpening, balanceOf } from '../../domain/ledger';
import { formatWhole } from '../../domain/money';
import { normalisePhone } from '../../domain/whatsapp';
import { S } from '../../strings';
import { customerName } from '../customerView';
import { useCustomer, useCustomerRows } from '../data';
import { Gone } from '../Gone';
import { goBack, openTab, replaceWith } from '../navigation';
import { ActionBar, AmountField, ASK_ABOVE, ErrorBox, readAmount, Sheet, TextField } from '../parts';
import { Screen } from '../Screen';
import { useAction } from '../useAction';

const LIMIT_CHOICES = [50_000, 100_000, 150_000];
const DEFAULT_LIMIT = 100_000;

/** The typed phone number: empty is fine, wrong is not. */
function readPhone(text: string): { phone: string | null; error: string | null } {
  if (!text.trim()) return { phone: null, error: null };
  const phone = normalisePhone(text);
  return { phone, error: phone ? null : S.customerForm.phoneBad };
}

export function NewCustomer() {
  const rows = useCustomerRows();
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const [opening, setOpening] = useState('');
  const [phoneText, setPhoneText] = useState('');
  const { busy, error, run } = useAction();

  const { phone, error: phoneError } = readPhone(phoneText);
  const openingAmount = readAmount(opening, ASK_ABOVE.debt);
  const openingUnclear = opening.trim() !== '' && openingAmount === null;
  const sameName = rows?.some((row) => row.customer.name === name.trim()) ?? false;

  const save = () =>
    run(async () => {
      const id = await actions.addCustomer(db, { name: name.trim(), phone, limit_millimes: limit, opening_millimes: openingAmount });
      replaceWith({ screen: 'customer', id });
    });

  return (
    <Screen
      back compact head={{ top: S.customerForm.newTop, big: S.customerForm.newBig, sub: S.customerForm.newSub }}
      bar={
        <ActionBar
          message={error ?? (sameName ? S.customerForm.sameName : S.customerForm.hint)} tone={error || sameName ? 'red' : 'blue'} buttonTone="blue"
          button={S.customerForm.add} disabled={busy || !name.trim() || phoneError !== null || openingUnclear} onPress={save}
        />
      }
    >
      <TextField label={S.customerForm.name} value={name} onChange={setName} autoFocus />
      <div className="field" role="group" aria-label={S.customerForm.limit}>
        {S.customerForm.limit}
        <div className="grid-3">
          {LIMIT_CHOICES.map((choice) => (
            <button key={choice} type="button" className="choice" aria-pressed={limit === choice} onClick={() => setLimit(choice)}>
              {S.money(formatWhole(choice))}
            </button>
          ))}
        </div>
      </div>
      <AmountField label={S.customerForm.opening} optional value={opening} onChange={setOpening} askAbove={ASK_ABOVE.debt} />
      <TextField label={S.customerForm.phone} optional value={phoneText} onChange={setPhoneText} inputMode="tel" error={phoneError} />
    </Screen>
  );
}

export function EditCustomer({ id }: { id: string }) {
  const data = useCustomer(id);
  if (data === undefined) return null;
  return data ? <EditForm key={id} {...data} /> : <Gone />;
}

function EditForm({ customer, entries }: NonNullable<ReturnType<typeof useCustomer>>) {
  const [name, setName] = useState(customer.name);
  const [phoneText, setPhoneText] = useState(customer.phone ? `+${customer.phone}` : '');
  const [opening, setOpening] = useState('');
  const [confirmErase, setConfirmErase] = useState(false);
  const { busy, error, run } = useAction();

  const { phone, error: phoneError } = readPhone(phoneText);
  const openingAmount = readAmount(opening, ASK_ABOVE.debt);
  const isClear = balanceOf(entries) === 0;
  const leave = () => openTab({ screen: 'customers' });

  return (
    <Screen
      back compact head={{ top: customerName(customer), big: S.customerForm.editBig, sub: S.customerForm.editSub }}
      bar={
        <ActionBar
          message={error ?? S.customerForm.editHint} tone={error ? 'red' : 'blue'} buttonTone="blue" button={S.save}
          disabled={busy || !name.trim() || phoneError !== null}
          onPress={() => run(async () => { await actions.updateCustomer(db, customer.id, { name: name.trim(), phone }); goBack(); })}
        />
      }
    >
      <TextField label={S.customerForm.name} value={name} onChange={setName} />
      <TextField label={S.customerForm.phone} optional value={phoneText} onChange={setPhoneText} inputMode="tel" error={phoneError} />
      {!activeOpening(entries) && (
        <div className="card padded">
          <AmountField label={S.customerForm.opening} value={opening} onChange={setOpening} askAbove={ASK_ABOVE.debt} />
          <button
            type="button" className="button" disabled={busy || !openingAmount}
            onClick={() => run(async () => { await actions.addOpening(db, { customer_id: customer.id, amount_millimes: openingAmount! }); goBack({ text: S.entry.creditSaved }); })}
          >
            {S.customerForm.openingAdd}
          </button>
        </div>
      )}
      <div className="card padded">
        <span className="hint">{isClear ? S.customerForm.archiveHint : S.customerForm.onlyWhenClear}</span>
        <button type="button" className="button" disabled={busy || !isClear} onClick={() => run(async () => { await actions.setCustomerArchived(db, customer.id, true); leave(); })}>
          {S.customerForm.archive}
        </button>
        <button type="button" className="button danger" disabled={busy || !isClear} onClick={() => setConfirmErase(true)}>{S.customerForm.erase}</button>
      </div>
      {confirmErase && (
        <Sheet
          title={S.customerForm.erase} onClose={() => setConfirmErase(false)}
          onSubmit={() => run(async () => { await actions.eraseCustomer(db, customer.id); leave(); })}
        >
          <span>{S.customerForm.eraseHint}</span>
          <ErrorBox text={error} />
          <button type="submit" className="button danger solid" disabled={busy}>{S.customerForm.eraseConfirm}</button>
          <button type="button" className="button" onClick={() => setConfirmErase(false)}>{S.cancel}</button>
        </Sheet>
      )}
    </Screen>
  );
}
