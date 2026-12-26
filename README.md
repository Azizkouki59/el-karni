# Shop ledger for the neighbourhood grocer

A phone app that replaces the paper credit notebook. [SPEC.md](SPEC.md) says how it
behaves, [design/](design) how it looks. Phase 1 is built: one phone, no server.

## Run it

```sh
npm ci
npm run dev        # development; open /?seed to load the mockup's invented shop
npm test           # logic and storage tests
npm run build      # type check, then production build in dist/
npm run e2e        # main flows on the production build (needs npm run build first)
```

The end-to-end tests need Chromium: run `npx playwright install chromium` once, or set
`CHROMIUM_PATH` to an existing one.

## Where things are

| Path | Contents |
|---|---|
| `src/domain/` | Rules as pure functions: money, ledger, limit, stock, summary, backup |
| `src/db/` | Storage on the phone. Every change goes through `actions.ts`, one transaction each |
| `src/ui/` | Screens |
| `src/strings.ts` | Every text shown |
| `src/app-name.ts` | The product name, the only place it is written |
| `src/pwa.ts` | Service worker updates |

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

- `dexie-react-hooks`: screens refresh by themselves when the data changes
- `vite-plugin-pwa` (build only): generates the service worker and the manifest
- `fake-indexeddb` (tests only): IndexedDB for Vitest
- `wrangler` (deploy and tests only): pins the deploy tool; the end-to-end tests run on its local server
