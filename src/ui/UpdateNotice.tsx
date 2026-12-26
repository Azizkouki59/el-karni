import { applyUpdate, useUpdateReady } from '../pwa';
import { S } from '../strings';

/** Shown on the main tabs only, so an update can never interrupt something being typed. */
export function UpdateNotice() {
  if (!useUpdateReady()) return null;
  return (
    <div className="notice update" role="status">
      <span>{S.update.ready}</span>
      <button type="button" onClick={applyUpdate}>{S.update.apply}</button>
    </div>
  );
}
