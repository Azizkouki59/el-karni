import { useSyncExternalStore } from 'react';

/**
 * Service worker updates. A new version is downloaded in the background and then
 * waits. It starts only when the owner taps "update", or by itself the next time the
 * app is opened after being fully closed. Nothing here touches the shop's data.
 */

let updateReady = false;
let registration: ServiceWorkerRegistration | null = null;
let reloadRequested = false;
const listeners = new Set<() => void>();

function announce(): void {
  updateReady = true;
  listeners.forEach((listener) => listener());
}

export async function startServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const hadController = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only the window whose owner tapped "update" reloads. Any other window is told
    // that a version is ready, and keeps whatever is being typed in it.
    if (reloadRequested) location.reload();
    else if (hadController) announce();
  });

  registration = await navigator.serviceWorker.register('/sw.js');
  if (registration.waiting) announce();
  registration.addEventListener('updatefound', () => {
    const worker = registration?.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) announce();
    });
  });
  // An installed app can stay open for days, so look again each time it comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => undefined);
  });
}

export function applyUpdate(): void {
  const waiting = registration?.waiting;
  if (!waiting) return location.reload();
  reloadRequested = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => updateReady,
  );
}
