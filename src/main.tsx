import './fonts/fonts.css';
import './ui/styles.css';
import { createRoot } from 'react-dom/client';
import { db } from './db/instance';
import { startServiceWorker } from './pwa';
import { requestPersistence } from './storage-safety';
import { startAccounts } from './sync/account';
import { App } from './ui/App';
import { open } from './ui/navigation';

if (import.meta.env.DEV) {
  const { seedFromAddress } = await import('./dev/seed');
  await seedFromAddress();
}
createRoot(document.getElementById('root')!).render(<App />);
void startServiceWorker().catch(() => undefined);
void requestPersistence().catch(() => undefined);
void startAccounts().then(async (cameBack) => {
  // The owner must see whether the sign-in worked. Without a shop, the first-run screen says it.
  if (cameBack && (await db.shop.count()) > 0) open({ screen: 'account' });
}).catch(() => undefined);
