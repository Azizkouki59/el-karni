import { type ChangeEvent, useRef, useState } from 'react';
import { restoreBackup } from '../db/backup-store';
import { db } from '../db/instance';
import { type Backup, BackupError, parseBackup } from '../domain/backup';
import { formatDay, formatTime } from '../domain/dates';
import { balanceOf } from '../domain/ledger';
import { formatMoney } from '../domain/money';
import { requestPersistence } from '../storage-safety';
import { S } from '../strings';
import { ErrorBox, Sheet } from './parts';
import { useAction } from './useAction';

/** Chooses a backup file, shows what is in it, and replaces everything only after a yes. */
export function RestoreButton({ label, onDone }: { label: string; onDone?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    try {
      setBackup(parseBackup(await file.text()));
    } catch (problem) {
      setFileError(S.restore.errors[problem instanceof BackupError ? problem.code : 'not_a_backup']);
    }
  };
  const restore = (chosen: Backup) =>
    run(async () => {
      await restoreBackup(db, chosen);
      void requestPersistence();
      setBackup(null);
      onDone?.();
    });

  return (
    <>
      <ErrorBox text={fileError} />
      {/* No file type filter: Android's file picker hides .json files behind it. */}
      <input ref={input} type="file" hidden onChange={choose} data-testid="restore-file" />
      <button type="button" className="button" onClick={() => input.current?.click()}>{label}</button>
      {backup && (
        <Sheet title={S.restore.title} onClose={() => setBackup(null)} onSubmit={() => restore(backup)}>
          <div className="card padded">
            <b>{S.restore.contains(backup.data.shop[0]!.name, backup.data.customer.length, backup.data.entry.length)}</b>
            <span>{S.restore.owed(formatMoney(balanceOf(backup.data.entry)))}</span>
            <span>{S.restore.from(`${formatDay(backup.exported_at, new Date())} ${formatTime(backup.exported_at)}`)}</span>
          </div>
          <div className="error">{S.restore.warning}</div>
          <ErrorBox text={error} />
          <button type="submit" className="button danger solid" disabled={busy}>{S.restore.confirm}</button>
          <button type="button" className="button" onClick={() => setBackup(null)}>{S.cancel}</button>
        </Sheet>
      )}
    </>
  );
}
