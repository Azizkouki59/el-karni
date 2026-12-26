import { useState } from 'react';
import { exportBackup, markExported } from '../db/backup-store';
import { db } from '../db/instance';
import { formatDay, formatTime } from '../domain/dates';
import { shareBackup } from '../share-backup';
import { S } from '../strings';
import { type SyncState, signIn, signOut, syncNow, takeShopFromAccount, useAccount } from '../sync/account';
import { useNow, useSyncProgress } from './data';
import { ErrorBox, NoticeBox, Sheet } from './parts';
import { useAction } from './useAction';

/** Shown only where the app has accounts and nobody is signed in. */
export function GoogleButton({ label, solid = false }: { label: string; solid?: boolean }) {
  const account = useAccount();
  const [error, setError] = useState<string | null>(null);
  if (account.status !== 'signed_out') return null;

  const go = async () => {
    setError(null);
    if (!navigator.onLine) return setError(S.account.needsInternet);
    await signIn().catch(() => setError(S.account.signInFailed));
  };
  return (
    <>
      <ErrorBox text={error ?? (account.reason === 'sign_in_failed' ? S.account.signInFailed : null)} />
      <button type="button" className={solid ? 'button solid' : 'button'} onClick={go}>{label}</button>
    </>
  );
}

export function AccountCard() {
  const account = useAccount();
  const { busy, error, run } = useAction();
  if (account.status === 'none') return null;
  return (
    <>
      <h2>{S.account.title}</h2>
      <div className="card padded">
        {account.status === 'signed_out' ? (
          <>
            {account.reason === 'by_owner' && <b role="status">{S.account.signedOut}</b>}
            {account.reason === 'expired' && <b role="status">{S.account.expired}</b>}
            <span>{S.account.why}</span>
            <GoogleButton label={S.account.google} solid />
          </>
        ) : (
          <>
            <b dir="ltr" className="email">{account.email}</b>
            <SyncStatus sync={account.sync} />
            <ErrorBox text={error} />
            {account.sync.kind === 'other_shop' ? (
              <OtherShop name={account.sync.shop.name} />
            ) : (
              <button type="button" className="button" disabled={busy} onClick={() => run(signOut)}>{S.account.signOut}</button>
            )}
          </>
        )}
      </div>
    </>
  );
}

const PROBLEMS = { failed: S.account.failed, not_yours: S.account.notYours } as const;

function SyncStatus({ sync }: { sync: SyncState }) {
  const progress = useSyncProgress();
  const now = useNow();
  if (sync.kind === 'other_shop') return <ErrorBox text={S.account.otherShop(sync.shop.name)} />;
  if (!progress) return null;

  const { waiting, lastSync } = progress;
  const isSaved = sync.kind === 'saved' && waiting === 0;
  return (
    <>
      <span role="status">{isSaved ? S.account.saved : sync.kind === 'busy' ? S.account.busy : waiting > 0 && S.account.waiting(waiting)}</span>
      {/* No internet is part of a normal day, not an error. */}
      {sync.kind === 'problem' && sync.problem === 'unreachable' && <NoticeBox notice={{ text: S.account.unreachable }} />}
      {sync.kind === 'problem' && sync.problem !== 'unreachable' && <ErrorBox text={PROBLEMS[sync.problem]} />}
      {lastSync && <span className="hint">{S.account.last(`${formatDay(lastSync, now)} ${formatTime(lastSync)}`)}</span>}
      {sync.kind === 'problem' && sync.problem !== 'not_yours' && (
        <button type="button" className="button solid" onClick={() => void syncNow()}>{S.account.again}</button>
      )}
    </>
  );
}

/** The phone holds one shop and the account another. Only the owner can choose. */
function OtherShop({ name }: { name: string }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  const saveFile = () =>
    run(async () => {
      if (await shareBackup(await exportBackup(db))) await markExported(db);
    });
  const take = () =>
    run(async () => {
      await takeShopFromAccount();
      setAsking(false);
    });
  return (
    <>
      <button type="button" className="button solid" disabled={busy} onClick={() => run(signOut)}>{S.account.keepPhone}</button>
      <button type="button" className="button" disabled={busy} onClick={() => setAsking(true)}>{S.account.takeAccount}</button>
      {asking && (
        <Sheet title={S.account.takeTitle(name)} onClose={() => setAsking(false)} onSubmit={take}>
          <div className="error">{S.account.takeWarning}</div>
          <ErrorBox text={error} />
          <button type="button" className="button" disabled={busy} onClick={saveFile}>{S.settings.share}</button>
          <button type="submit" className="button danger solid" disabled={busy}>{S.account.takeConfirm}</button>
          <button type="button" className="button" onClick={() => setAsking(false)}>{S.cancel}</button>
        </Sheet>
      )}
    </>
  );
}
