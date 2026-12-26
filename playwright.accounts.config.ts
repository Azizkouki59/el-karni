import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

const PORT = 4174;
const env = {
  VITE_SUPABASE_URL: process.env.SUPABASE_URL ?? 'http://localhost:54321',
  VITE_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_local',
};

/** The app built with accounts, against a running Supabase: see "Accounts" in README.md. */
export default defineConfig({
  ...base,
  testDir: 'tests/e2e-accounts',
  // Its own folder, so that both browser suites can run at the same time.
  outputDir: 'test-results-accounts',
  use: { ...base.use, baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npx vite build --outDir dist-accounts && npx vite preview --outDir dist-accounts --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env,
  },
});
