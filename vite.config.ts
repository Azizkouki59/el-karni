import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { APP_NAME } from './src/app-name.ts';

const appNameInHtml: Plugin = {
  name: 'app-name-in-html',
  transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME),
};

export default defineConfig({
  plugins: [
    react(),
    appNameInHtml,
    VitePWA({
      // "prompt": a new version waits until the owner asks for it.
      registerType: 'prompt',
      // Registration lives in src/pwa.ts: the plugin's own code reloads every open
      // window, which could interrupt a credit being entered.
      injectRegister: null,
      manifest: {
        id: '/',
        name: APP_NAME,
        short_name: APP_NAME,
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0F3D7A',
        background_color: '#EDF3F8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        navigateFallback: '/index.html',
        // Removes outdated file caches only. The ledger is in IndexedDB, which the
        // service worker never touches.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
