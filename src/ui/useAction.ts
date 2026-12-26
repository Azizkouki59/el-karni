import { useRef, useState } from 'react';
import { LedgerError } from '../domain/ledger';
import { S } from '../strings';

/** Runs one save at a time, and turns a failure into a message the owner can read. */
export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof LedgerError ? S.errors[e.code] : S.errors.saveFailed);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
