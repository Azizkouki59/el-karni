import { defineConfig } from 'vitest/config';

/** Needs a running Supabase: see "Accounts" in README.md. */
export default defineConfig({
  test: { include: ['tests/server/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
