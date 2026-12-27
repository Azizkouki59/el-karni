import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import * as actions from '../../db/actions';
import { exportBackup, markExported } from '../../db/backup-store';
import { db } from '../../db/instance';
import { formatDay } from '../../domain/dates';
import type { Shop } from '../../domain/types';
import { downloadBackup, shareBackup } from '../../share-backup';
import { requestPersistence } from '../../storage-safety';
import { S } from '../../strings';
import { useLastExport, useNow, useSyncProgress } from '../data';
import { Icon, ICONS } from '../icons';
import { open } from '../navigation';
import { ErrorBox, NoticeBox, TextField } from '../parts';
import { useAccount } from '../../sync/account';
import { RestoreButton } from '../RestoreButton';
import { Screen } from '../Screen';
import { accountSummary } from './Account';
import { useAction } from '../useAction';

export function Settings({ shop }: { shop: Shop }) {
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState(shop.name);
  const [isSafe, setIsSafe] = useState<boolean | null>(null);
  const account = useAccount();
  const lastExport = useLastExport();
  const progress = useSyncProgress();
  const now = useNow();
  const archived = useLiveQuery(async () => (await db.customer.toArray()).filter((c) => c.archived && c.name)) ?? [];
  const { busy, error, run } = useAction();

  useEffect(() => {
    requestPersistence().then(setIsSafe, () => setIsSafe(false));
  }, []);

  const save = (send: typeof downloadBackup | typeof shareBackup) =>
    run(async () => {
      if (!(await send(await exportBackup(db)))) return;
      await markExported(db);
      setMessage(S.settings.exported);
    });
  const lastText = lastExport?.at ? S.settings.last(formatDay(lastExport.at, now)) : S.settings.lastNever;

  return (
    <Screen back compact head={{ top: S.settings.top, big: S.settings.big, sub: S.settings.sub }}>
      {message && <NoticeBox notice={{ text: message }} />}
      <ErrorBox text={error} />
      {account.status !== 'none' && (
        <button type="button" className="card account-row" onClick={() => open({ screen: 'account' })}>
          <Icon path={ICONS.phone} size={28} />
          <span className="who"><b>{S.account.title}</b><span className="hint">{accountSummary(account, progress?.waiting ?? 0)}</span></span>
          <Icon path={ICONS.forward} />
        </button>
      )}
      <h2>{S.settings.backup}</h2>
      <div className="card padded">
        <span>{account.status === 'signed_in' ? S.settings.backupTextWithAccount : S.settings.backupText}</span>
        <b>{lastText}</b>
        <button type="button" className="button solid" disabled={busy} onClick={() => save(shareBackup)}>{S.settings.share}</button>
        <button type="button" className="button" disabled={busy} onClick={() => save(downloadBackup)}>{S.settings.download}</button>
        <span className="hint">{S.settings.privacy}</span>
        <RestoreButton label={S.settings.restore} onDone={() => setMessage(S.restore.done)} />
        {isSafe !== null && <span className="hint">{isSafe ? S.settings.storageSafe : S.settings.storageUnsafe}</span>}
      </div>
      <div className="card padded">
        <TextField label={S.settings.shopName} value={name} onChange={setName} />
        <button type="button" className="button" disabled={busy || !name.trim() || name.trim() === shop.name} onClick={() => run(() => actions.renameShop(db, name.trim()))}>{S.save}</button>
      </div>
      {archived.length > 0 && (
        <>
          <h2>{S.settings.archived}</h2>
          <div className="card">
            {archived.map((c) => (
              <div key={c.id} className="simple-row">
                <span>{c.name}</span>
                <button type="button" className="link" onClick={() => run(() => actions.setCustomerArchived(db, c.id, false))}>{S.settings.unarchive}</button>
              </div>
            ))}
          </div>
        </>
      )}
    </Screen>
  );
}
