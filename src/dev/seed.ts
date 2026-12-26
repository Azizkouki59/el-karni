import { restoreBackup } from '../db/backup-store';
import { db } from '../db/instance';
import { mockBackup } from './mock-data';

/** Development only: opening the app with ?seed replaces the data with the mockup's shop. */
export async function seedFromAddress(): Promise<void> {
  if (!new URLSearchParams(location.search).has('seed')) return;
  await restoreBackup(db, mockBackup(new Date()));
  history.replaceState(null, '', '/');
}
