import './fonts/fonts.css';
import './ui/styles.css';
import { createRoot } from 'react-dom/client';
import { startServiceWorker } from './pwa';
import { requestPersistence } from './storage-safety';
import { App } from './ui/App';

if (import.meta.env.DEV) {
  const { seedFromAddress } = await import('./dev/seed');
  await seedFromAddress();
}
createRoot(document.getElementById('root')!).render(<App />);
void startServiceWorker().catch(() => undefined);
void requestPersistence().catch(() => undefined);
