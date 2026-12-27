import { type FormEvent, type ReactNode, useEffect, useId, useRef } from 'react';
import { formatMoney, misreadMillimes, parseMoney } from '../domain/money';
import type { Millimes } from '../domain/types';
import { S } from '../strings';
import { Icon, ICONS } from './icons';
import type { Notice } from './navigation';

/** The message and main button at the bottom of a form. */
export function ActionBar(props: {
  message: string;
  /** The message is the outcome of what was typed, not a hint. */
  isResult?: boolean;
  tone?: 'blue' | 'red' | 'green';
  button: string;
  buttonTone?: 'blue' | 'red' | 'green';
  disabled: boolean;
  onPress: () => void;
}) {
  const { message, isResult = false, tone = 'blue', button, buttonTone = tone, disabled, onPress } = props;
  return (
    <>
      <div className={`bar-message ${tone}${isResult ? ' result' : ''}`} role="status">{message}</div>
      <button type="button" className={`bar-button raised ${buttonTone}`} disabled={disabled} onClick={onPress}>{button}</button>
    </>
  );
}

export function NoticeBox({ notice, onUndo, busy = false }: { notice: Notice; onUndo?: (entryId: string) => void; busy?: boolean }) {
  const { text, undoEntryId } = notice;
  return (
    <div className={busy ? 'notice busy' : 'notice done'} role="status">
      <i className={busy ? 'turning' : undefined}><Icon path={busy ? ICONS.sync : ICONS.done} stroke={busy ? 2.4 : 3} /></i>
      <span>{text}</span>
      {undoEntryId && onUndo && (
        <button type="button" onClick={() => onUndo(undoEntryId)}>{S.entry.undo}</button>
      )}
    </div>
  );
}

/** The eight-pointed star of the zellij, with a letter. */
export function Star({ letter }: { letter: string }) {
  return (
    <svg className="star" aria-hidden="true" width="48" height="48" viewBox="0 0 48 48">
      <g>
        <rect x="8" y="8" width="32" height="32" />
        <rect x="8" y="8" width="32" height="32" transform="rotate(45 24 24)" />
      </g>
      <text x="24" y="31" textAnchor="middle">{letter}</text>
    </svg>
  );
}

export function ErrorBox({ text }: { text: string | null }) {
  return text ? <div className="error" role="alert">{text}</div> : null;
}

export function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  inputMode?: 'text' | 'numeric' | 'tel';
  error?: string | null;
  optional?: boolean;
}) {
  const { label, value, onChange, autoFocus, inputMode = 'text', error, optional = false } = props;
  return (
    <label className="field">
      <span>{label}{optional && <span className="optional"> {S.optional}</span>}</span>
      <input
        type="text" inputMode={inputMode} autoComplete="off" value={value} autoFocus={autoFocus}
        dir={inputMode === 'text' ? undefined : 'ltr'} aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

/**
 * From this number up, an amount typed without a comma is probably in millimes, so
 * the owner is asked. Debts and payments of 100 to 999 dinars are plausible; one
 * grocery credit of that size is not.
 */
export const ASK_ABOVE = { debt: 1000, credit: 100 } as const;
type AskAbove = (typeof ASK_ABOVE)[keyof typeof ASK_ABOVE];

/** The typed amount, or null while it is empty, wrong or could be read two ways. */
export function readAmount(text: string, askAbove: AskAbove): Millimes | null {
  return misreadMillimes(text, askAbove) === null ? parseMoney(text) : null;
}

export function AmountField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  askAbove: AskAbove;
  big?: boolean;
  autoFocus?: boolean;
  optional?: boolean;
}) {
  const { label, value, onChange, askAbove, big = false, autoFocus, optional = false } = props;
  const otherReading = misreadMillimes(value, askAbove);
  const dinars = parseMoney(value);
  const id = useId();
  const question = useRef<HTMLDivElement>(null);
  const isAsking = otherReading !== null;
  // With the keyboard open, the question would appear below the visible part of the form.
  useEffect(() => {
    if (isAsking) question.current?.scrollIntoView({ block: 'nearest' });
  }, [isAsking]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span className="optional"> {S.optional}</span>}</label>
      <div className="amount-box">
        <input
          id={id} type="text" inputMode="decimal" autoComplete="off" dir="ltr" className={big ? 'amount-big' : 'amount'}
          value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)}
        />
        <span className="unit" aria-hidden="true">{S.currency}</span>
      </div>
      {otherReading !== null && dinars !== null ? (
        <div ref={question} className="did-you-mean" role="group" aria-label={S.amount.didYouMean}>
          <span>{S.amount.didYouMean}</span>
          <div className="grid-2">
            {[otherReading, dinars].map((amount) => (
              <button key={amount} type="button" className="choice" onClick={() => onChange(formatMoney(amount))}>
                {S.money(formatMoney(amount))}
              </button>
            ))}
          </div>
        </div>
      ) : (
        value.trim() !== '' && dinars === null && <span className="field-error">{S.amount.unclear}</span>
      )}
    </div>
  );
}

/** A dialog at the bottom of the screen. The phone's back button closes it. */
export function Sheet({ title, onClose, onSubmit, children }: {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <dialog
      ref={dialog} className="sheet" aria-label={title} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form onSubmit={submit}>
        <h2>{title}</h2>
        {children}
      </form>
    </dialog>
  );
}
