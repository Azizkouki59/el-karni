import type { Backup } from './domain/backup';

function backupFile(backup: Backup, type: string, extension: string): File {
  const d = new Date(backup.exported_at);
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
  return new File([JSON.stringify(backup)], `backup-${stamp}.${extension}`, { type });
}

/** Saves the file in the phone's downloads. */
export async function downloadBackup(backup: Backup): Promise<boolean> {
  const file = backupFile(backup, 'application/json', 'json');
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

/**
 * Opens the phone's share menu. Returns false when the owner closes it. The file is
 * plain text because Android browsers refuse to share .json files.
 */
export async function shareBackup(backup: Backup): Promise<boolean> {
  const file = backupFile(backup, 'text/plain', 'txt');
  if (!navigator.canShare?.({ files: [file] })) return downloadBackup(backup);
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    return downloadBackup(backup);
  }
}
