import { defineConfig } from '@playwright/test';

const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4173',
    // The target: a cheap Android phone, 360 px wide.
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    locale: 'ar-TN',
    timezoneId: 'Africa/Tunis',
    launchOptions: executablePath ? { executablePath } : {},
  },
  // Runs the production build on Cloudflare's local asset server, with wrangler.jsonc.
  webServer: {
    command: 'npm run serve',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
});
