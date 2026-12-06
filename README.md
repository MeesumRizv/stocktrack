# StockTrack

Stock tracking and reordering for fast-food kitchens. It shows what's running low, what's being wasted and what
the kitchen has made, and it takes live input from AI cameras at the counter and in the kitchen through an API.

**Live demo: https://stocktrack-orcin.vercel.app**

> v0.3: full-stack, with a Postgres database and a camera API. It runs on demo data, and the cameras are simulated
> (`npm run simulate`) until the real AI models are ready.

## Features
- **Reorder alerts** ranked by urgency, with the reason, a suggested order quantity and its cost
- **Notifications** grouped by urgency, with read/unread tracking
- **Item detail panel** for every item: status, history and editable settings (par, reorder point, cost, supplier)
- **Supplier order list** built from the alerts and grouped by supplier, ready to copy or print
- **Camera API**: the counter and kitchen cameras post what they see (sold, wasted, produced) and stock updates live
- **Waste tracking**: daily waste cost for the last 7 days and the items wasted most, computed from real events
- **Activity feed** of every stock change, tagged by source (counter camera, kitchen camera or manual entry)
- **Manual logging** of deliveries, waste and kitchen batches. Add an item once; after that you only enter quantities.
- Light and dark mode, responsive layout, keyboard and screen-reader friendly

## Getting started
```bash
npm install
npm run dev
```
Open http://localhost:3000. The first visit creates a local database in `.data/` and fills it with a demo kitchen.
No database install or account is needed.

To feed in live camera detections, run this in a second terminal:
```bash
npm run simulate
```

## Camera API
```http
POST /api/camera/events
Authorization: Bearer <CAMERA_API_KEY>
Content-Type: application/json

{
  "camera": "counter-camera",
  "detections": [
    { "itemId": "beef-patty", "type": "sold", "quantity": 2, "confidence": 0.94 },
    { "itemName": "Frozen fries", "type": "wasted", "quantity": 0.4, "confidence": 0.88, "note": "Held too long" }
  ]
}
```
- `counter-camera` may report `sold` and `wasted`; `kitchen-camera` may report `produced` and `wasted`.
- Items can be given by `itemId` or `itemName` (case-insensitive). `timestamp` (ISO 8601) is optional and
  defaults to now.
- A batch of up to 100 detections is accepted or rejected as a whole. Errors come back as `{ "error": "..." }` with
  status 400 (invalid body), 401 (bad key) or 422 (unknown item, or a type that camera can't report).

Other endpoints used by the app: `GET /api/state`, `POST /api/events`, `POST /api/items`, `PATCH /api/items/:id`,
`POST /api/alerts/seen`, `PATCH /api/settings`, `POST /api/demo/reset`, `GET /api/export`, `GET /api/health`.

## Deploying
See [DEPLOY.md](DEPLOY.md): Vercel plus a free hosted Postgres (e.g. Neon), about 10 minutes.

## Tech
Next.js 16 (App Router, route handlers) · React 19 · TypeScript · Tailwind CSS 4 · Drizzle ORM · Postgres
(PGlite locally) · Zod · lucide-react

## Project structure
```
drizzle/            SQL migrations (generated from the schema, applied automatically on startup)
scripts/
  simulate-cameras.mjs   fake counter/kitchen cameras that post to the camera API
src/
  app/              pages (/, /inventory, /activity, /cameras, /settings) and API routes (app/api/*)
  components/       app shell, panels, dialogs (item panel, order list, log stock), notifications
    pages/          page bodies for Inventory, Activity, Cameras, Settings
  lib/              shared by browser and server: types, reorder logic, analytics, API client, store
  server/
    db/             schema and connection (Postgres via DATABASE_URL, or embedded PGlite)
    repo.ts         every database read and write
    seed.ts         demo kitchen with 7 days of generated history
    validation.ts   request schemas (Zod)
```
