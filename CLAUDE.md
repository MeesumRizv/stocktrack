@AGENTS.md

# StockTrack: project notes

Stock tracking and reordering for a fast-food kitchen. This is a portfolio project.
"StockTrack" is a working name (the user chose to keep it, with the blue theme and $ currency).

## Live deployment
- Site: https://stocktrack-orcin.vercel.app (Vercel team "blastquest", project "stocktrack", Hobby plan)
- Code: https://github.com/MeesumRizv/stocktrack (public). Every push to `main` redeploys production.
- Database: Neon, added via Vercel Storage → Neon (Marketplace). It injects DATABASE_URL plus PG*/POSTGRES_* vars
  for Production and Preview. (A Vercel *Blob* store was created by mistake first; Blob is file storage, not a database.)
- Production secrets: CAMERA_API_KEY, CRON_SECRET, DEMO_TIMEZONE=America/Edmonton (local copy in `.env.vercel`, gitignored).
  CAMERA_API_KEY matches `.env.vercel` (verified 2026-12-06). CRON_SECRET in Vercel differs from the file, which is
  fine: Vercel Cron sends its own stored value.
- Feed the live demo: `set -a; . ./.env.vercel; set +a; npm run simulate -- --url=https://stocktrack-orcin.vercel.app`
  (in Claude Code run it unsandboxed: Node's fetch ignores the sandbox proxy).
- Env vars after the import screen: in the newer Vercel UI they're under Settings → Environments → Production.
- After changing env vars, redeploy (push a commit or use Redeploy). Check with `/api/health`: it reports
  `driver`, which variable it used, and on failure the problem plus database variable *names*.
- Commits use the GitHub no-reply email (127877529+MeesumRizv@users.noreply.github.com), set in the repo's git config.

## Vision (not all built yet)
- **Counter camera (AI):** sees items sold or wasted at the counter and logs `sold` / `wasted` events.
- **Kitchen camera (AI):** sees production (e.g. a batch of coleslaw being made) and logs `produced` events.
- **Manual entry:** log deliveries, waste or batches by hand. You add an item once; after that you just pick it and type a quantity.
- **Low-stock warnings:** notifications that say how urgent each reorder is.
- The AI models will be built in-house later.

## What exists now (v0.3, 2026-12-06)
A full-stack app (Next.js + Postgres) running on demo data, with a sidebar (Dashboard, Inventory, Activity, Cameras, Settings) and a
top bar (page title, notifications bell, "Log stock").
- **Dashboard:** stat tiles, reorder alerts (with an "Order list" button), activity feed, stock table, 7-day waste chart
- **Inventory:** counts per priority, the full stock table, "Add item", "Order list"
- **Activity:** today's totals by type (at cost) and the full feed, filterable by source and type
- **Cameras:** a card per camera (simulated status, detections today, average confidence, last seen, recent
  detections) and the planned pipeline for connecting real cameras
- **Settings:** store name, export all data as JSON, reset the demo data
- **Notifications dropdown** (bell): alerts grouped Urgent / High / Medium, with unread dots, "Mark all as read",
  and a shortcut to the order list. An alert that changes priority (e.g. Medium → Urgent) counts as unread again.
  Opening an item marks its alert as read.
- **Item detail panel** (click any item: in the stock table, alerts, notifications or activity feed): status and
  suggested action, Log delivery / batch and Log waste buttons, key numbers, level vs par, today's totals, recent
  activity. A Settings tab edits name, category, reorder point, par, daily usage, pack size, cost, delivery time
  and supplier (the unit is fixed after creation).
- **Supplier order list:** built from the alerts and grouped by supplier, with editable quantities and tick boxes,
  per-supplier subtotals and a total, plus a "Make in kitchen" list for prepared items. Copy (with a fallback for
  browsers that block the clipboard API) and Print (a clean print-only layout).
- **Log stock dialog:** Received / Wasted / Made in kitchen, plus "Add a new item" for first-time items
- **Backend:** Postgres via Drizzle ORM. Locally it's PGlite (embedded Postgres, data in `.data/pglite`); in
  production it's any hosted Postgres via `DATABASE_URL`. Migrations in `./drizzle` run automatically on startup.
  The first request seeds the demo kitchen: 18 items, 7 days of generated history (deterministic) and today's
  activity, placed in the viewer's time zone.
- **Camera API:** `POST /api/camera/events` with `Authorization: Bearer $CAMERA_API_KEY`. The counter camera may
  report sold and wasted, the kitchen camera produced and wasted. Batches are all-or-nothing.
- **Camera simulator:** `npm run simulate` posts realistic detections every 8 s, so the dashboard updates live.
- The browser re-fetches `/api/state` every 15 s while the tab is visible, so camera events show up without a reload.
- Light and dark mode follow the OS setting. Responsive down to phone width (the sidebar becomes a slide-in menu).

## Stack
Next.js 16.5 (App Router, route handlers, Turbopack, `cacheComponents` on), React 19, TypeScript, Tailwind CSS 4,
Drizzle ORM 0.45, PGlite 0.6 (local) / node-postgres (production), Zod 4, lucide-react icons.
Hosting plan: Vercel + Neon (free tiers). Steps are in DEPLOY.md; not deployed yet (needs the user's accounts).

## Run
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
npm run simulate     # fake camera detections (needs the dev server running)
npm run db:generate  # after editing src/server/db/schema.ts: writes a new SQL migration to ./drizzle
```
Secrets live in `.env.local` (gitignored; `.env.example` lists them). Locally only `CAMERA_API_KEY` is needed.
To start the local database fresh, stop the dev server and delete `.data/`.
Note for Claude Code sessions: Turbopack needs to bind local ports, so `next build` / `next dev` fail inside the
Bash sandbox ("binding to a port: Operation not permitted"). Run them unsandboxed, or set
`sandbox.network.allowLocalBinding: true`. If a build failed in the sandbox, `rm -rf .next` before retrying.

## Code map
- `src/lib/types.ts`: data model. Every stock change is a `StockEvent` with a `type` (sold / wasted / produced / received) and a `source` (counter-camera / kitchen-camera / manual). This is the contract the cameras will write to.
- `src/lib/inventory.ts`: reorder logic (`getItemStatus`), `alertKey`, and formatters.
- `src/lib/mock-data.ts`: demo items, today's events (times relative to now), 7-day history.
- `src/lib/store.tsx`: browser store. Loads `/api/state`, polls it, applies each API response. `useInventory()` for
  data and actions (all async), `<StoreReady>` to gate data-driven UI (shows a skeleton, or an error with retry).
- `src/lib/api.ts` / `api-types.ts`: fetch wrapper and the response shapes shared with the server.
- `src/lib/analytics.ts`: 7-day used/wasted cost and waste-by-item, computed from events.
- `src/lib/dates.ts`: date keys and time-zone helpers (the server places demo times in the viewer's zone).
- `src/server/db/`: Drizzle schema and connection. `src/server/repo.ts`: every read and write (transactions,
  `SELECT … FOR UPDATE` on items so concurrent writes stay correct). `src/server/seed.ts`: demo data.
  `src/server/validation.ts`: Zod request schemas. `src/server/http.ts`: error-to-JSON wrapper, secret checks.
- `src/app/api/*`: thin route handlers over `repo.ts`. GET handlers call `connection()` so nothing is prerendered.
- `scripts/simulate-cameras.mjs`: the camera simulator (plain Node, no build step).
- `src/components/AppShell.tsx`: sidebar, top bar and mobile menu around every page.
- `src/components/UIProvider.tsx`: app-wide dialogs and toasts. `useUI()` gives `openLog`, `openItem`, `openOrderList`, `toast`.
- `src/components/pages/*`: Inventory, Activity, Cameras and Settings page bodies. `Dashboard.tsx` is the home page.
- `src/components/*`: panels and dialogs (`ItemDrawer`, `OrderListDialog`, `NotificationsMenu`, `LogStockDialog`...).
  `ui.tsx` holds the shared Card, PriorityBadge, SegmentedControl, Field and button styles.
- `src/app/globals.css`: design tokens (light and dark) mapped to Tailwind colour names (`bg-surface`, `text-ink`,
  ...), plus print styles for the order list.

## Reorder rules (`getItemStatus`)
- **Urgent:** out of stock, or runs out before a delivery could arrive (days left ≤ lead time)
- **High:** at or below the reorder point
- **Medium:** runs out within 2 days after the lead time
- **Suggested quantity** = par − on hand + (daily usage × lead time), rounded up to whole packs
- Prepared items (`isPrepared`, e.g. coleslaw) have a lead time of 0 and say "Make" instead of "Order".

## Decisions
- Data is fetched in the browser, so the store only exists on the client. The layout always renders the page (Next
  16's instant-navigation check requires it); each `page.tsx` wraps its body in
  `<StoreReady fallback={<PageSkeleton/>}>`, and the shell shows its data-driven parts once the store loads.
- One Postgres codebase for both environments: PGlite locally (zero setup) and hosted Postgres in production. SQLite
  was rejected because serverless hosts can't keep a database file. On Vercel without `DATABASE_URL` the app fails
  with a clear message instead of silently using a throwaway embedded database.
- Manual waste larger than on-hand is rejected (409). Camera detections are recorded anyway, and on-hand stops at 0.
- No user accounts yet (the user's choice). Any visitor can log, edit or reset. Only the camera API is protected.
- The public demo resets daily via Vercel Cron (`vercel.json`, `GET /api/demo/reset` with `CRON_SECRET`).
- Modal UI uses native `<dialog>` with `showModal()` (focus trap and Esc for free). `showModal()` focuses the first
  button, so dialogs focus their main field themselves. Toasts are `popover` elements so they show above open dialogs.
- Status colours always come with an icon and a label, never colour alone.
- Charts are hand-built with HTML/CSS (no chart library) to keep dependencies small.
- Order lists always show cents so the columns line up.

## Open issues / next steps
- User accounts and per-store data (multi-store); rate limiting on the public endpoints
- Real camera status (online/offline heartbeats) and per-camera API keys
- No automated tests yet: add API tests (repo functions against an in-memory PGlite)
- Real notifications (browser push, SMS or email) for Urgent and High alerts
- Recipes: making a coleslaw batch should use up cabbage, carrots and mayo
- Learn `avgDailyUsage` from event history instead of setting it by hand
- Edit / undo for logged entries; delete or archive items
- Send order lists straight to suppliers (email) and track open orders until they arrive
