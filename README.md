# Shop ledger for the neighbourhood grocer

A phone app that replaces the paper credit notebook. [SPEC.md](SPEC.md) says how it
behaves, [design/](design) how it looks. Phases 1 and 2 are built: the app
on the phone, and an optional account that keeps a copy of the ledger.

## Run it

```sh
npm ci
npm run dev        # development; open /?seed to load the mockup's invented shop
npm test           # logic and storage tests
npm run build      # type check, then production build in dist/
npm run e2e        # main flows on the production build (needs npm run build first)

# These need a local Supabase, see "Accounts"
npm run test:server        # isolation between shops, and sync
npm run test:e2e-accounts  # sign-in and sync in the browser
```

The end-to-end tests need Chromium: run `npx playwright install chromium` once, or set
`CHROMIUM_PATH` to an existing one.

## Where things are

| Path | Contents |
|---|---|
| `src/domain/` | Rules as pure functions: money, ledger, limit, summary, backup |
| `src/db/` | Storage on the phone. Every change goes through `actions.ts`, one transaction each |
| `src/sync/` | The owner's account: `engine.ts` copies both ways, `remote.ts` talks to Supabase, `account.ts` decides when |
| `src/ui/` | Screens |
| `supabase/migrations/` | The server's tables, access rules and the two sync functions |
| `src/strings.ts` | Every text shown |
| `src/app-name.ts` | The product name, the only place it is written |
| `src/pwa.ts` | Service worker updates |

## Accounts

Two build variables, set in `.env.production`, turn accounts on. Without them the app has no
sign-in and stays on one phone:

- `VITE_SUPABASE_URL`: the project's address
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the key that starts with `sb_publishable_`

Both are public: they are in every page the app serves, and Row Level Security protects the
data. A secret or `service_role` key must never be used here.

Setting up a project:

1. Apply `supabase/migrations/`.
2. In Google Cloud, create an OAuth client of type "Web application" whose redirect address is
   `<project address>/auth/v1/callback`. Type its id and secret in Supabase, under
   Authentication > Sign In / Providers > Google. They belong nowhere else.
3. Under Authentication > URL Configuration, set the Site URL to the app's address, and add
   that address followed by `/` to the redirect URLs.
4. Turn off the Email provider: owners sign in with Google only.

The server tests use a local Supabase (`npx supabase start`, needs Docker) and refuse to run
on any other. Give them its address and key in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

## Hosting

Cloudflare Workers static assets, without a Worker script (`wrangler.jsonc`). Cloudflare
builds and deploys every push to `main`:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Preview builds: disabled. The data belongs to the address, so only the main one is used.

The Worker's name in the dashboard must be the `name` in `wrangler.jsonc`.

**Moving to a permanent domain.** No address is written in the code. Add the domain in the
dashboard and set the build variable `VITE_TRIAL` to `off`, which removes the trial label.
The data does not follow a change of address: each phone must export a backup at the old
address and restore it at the new one.

## Dependencies beyond the specified stack

- `@supabase/supabase-js`: sign-in and calls to the accounts server, loaded only when accounts are on
- `dexie-react-hooks`: screens refresh by themselves when the data changes
- `vite-plugin-pwa` (build only): generates the service worker and the manifest
- `fake-indexeddb` (tests only): IndexedDB for Vitest
- `wrangler` (deploy and tests only): pins the deploy tool; the end-to-end tests run on its local server
