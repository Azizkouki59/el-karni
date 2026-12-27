import { useState } from 'react';
import { exportBackup, markExported } from '../../db/backup-store';
import { db } from '../../db/instance';
import { formatDay, formatTime } from '../../domain/dates';
import { shareBackup } from '../../share-backup';
import { S } from '../../strings';
import { type Account as AccountInfo, type SyncState, signOut, syncNow, takeShopFromAccount, useAccount } from '../../sync/account';
import { useNow, useSyncProgress } from '../data';
import { GoogleButton } from '../GoogleButton';
import { Icon, ICONS } from '../icons';
import { ErrorBox, NoticeBox, Sheet, Star } from '../parts';
import { Screen } from '../Screen';
import { TwoPhones } from '../TwoPhones';
import { useAction } from '../useAction';

/** The account in one line, for the settings. */
export function accountSummary(account: AccountInfo, waiting: number): string {
  if (account.status !== 'signed_in') return S.account.notConnected;
  switch (account.sync.kind) {
    case 'other_shop': return S.account.mustChoose;
    case 'problem': return account.sync.problem === 'unreachable' ? S.account.offline : S.account.notSaved;
    case 'saved': return waiting === 0 ? S.account.saved : S.account.waiting(waiting);
    default: return S.account.busy;
  }
}

export function Account() {
  const account = useAccount();
  return account.status === 'signed_in' ? <SignedIn {...account} /> : <SignIn account={account} />;
}

function SignIn({ account }: { account: AccountInfo }) {
  const reason = account.status === 'signed_out' ? account.reason : null;
  return (
    <Screen
      back head={{ top: S.account.title, big: S.account.big, isName: true, sub: S.account.sub }}
      bar={
        <>
          <GoogleButton label={S.account.google} main />
          <div className="bar-message blue">{S.account.password}</div>
        </>
      }
    >
      {reason === 'by_owner' && <NoticeBox notice={{ text: S.account.signedOut }} />}
      {reason === 'expired' && <div className="notice update" role="status"><span>{S.account.expired}</span></div>}
      <TwoPhones />
      <ul className="points">
        <li><Icon path={ICONS.edit} />{S.account.pointSaved}</li>
        <li><Icon path={ICONS.phone} />{S.account.pointLost}</li>
        <li><Icon path={ICONS.offline} />{S.account.pointOffline}</li>
      </ul>
    </Screen>
  );
}

function SignedIn({ email, sync }: { email: string; sync: SyncState }) {
  const { busy, error, run } = useAction();
  // A long address breaks before the @ rather than anywhere.
  const at = Math.max(email.lastIndexOf('@'), 0);
  const [name, domain] = [email.slice(0, at), email.slice(at)];
  return (
    <Screen back head={{ top: S.settings.top, big: S.account.title, sub: S.account.signedInSub }}>
      <ErrorBox text={error} />
      <div className="card padded">
        <div className="owner">
          <Star letter={email.charAt(0).toUpperCase()} />
          <b dir="ltr" className="email">{name}<wbr />{domain}</b>
        </div>
        <SyncStatus sync={sync} />
        {sync.kind === 'other_shop' && <OtherShop name={sync.shop.name} />}
      </div>
      {sync.kind !== 'other_shop' && (
        <div className="card padded">
          <span className="hint">{S.account.signOutHint}</span>
          <button type="button" className="button" disabled={busy} onClick={() => run(signOut)}>{S.account.signOut}</button>
        </div>
      )}
    </Screen>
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
      <div className={isSaved ? 'sync-status saved' : 'sync-status'}>
        <span className={sync.kind === 'busy' ? 'turning' : undefined}>
          <Icon path={isSaved ? ICONS.done : sync.kind === 'problem' ? ICONS.phone : ICONS.sync} stroke={2.6} />
        </span>
        <b role="status">{isSaved ? S.account.saved : sync.kind === 'busy' || waiting === 0 ? S.account.busy : S.account.waiting(waiting)}</b>
      </div>
      {/* No internet is part of a normal day, not an error. */}
      {sync.kind === 'problem' && sync.problem === 'unreachable' && <span className="hint">{S.account.unreachable}</span>}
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
