import { useEffect } from 'react';
import { openTab } from './navigation';

/** For a customer or product that no longer exists, for example after a restore: back to the list. */
export function Gone() {
  useEffect(() => openTab({ screen: 'customers' }), []);
  return null;
}
