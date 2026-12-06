# Deploying StockTrack

Hosting: **Vercel** for the app and a hosted **Postgres** for data. Both have free tiers that cover a portfolio
demo. Locally you don't need any of this: `npm run dev` uses an embedded database.

## 1. Put the code on GitHub
Create a repository and push this folder to it. `.env.local` and `.data/` are ignored, so no secrets or local data
get pushed.

## 2. Create a Postgres database
Easiest: do it inside Vercel after step 3. In the project's **Storage** tab choose **Create Database → Neon**
(Serverless Postgres, not *Blob*, which is file storage), pick the Free plan, and connect it to the project with
**Production** ticked. That adds `DATABASE_URL` automatically, so skip pasting it in step 3.

Or use any hosted Postgres yourself: e.g. sign up at neon.tech and copy the **pooled** connection string
(`postgres://user:password@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require`), or Supabase's
"Transaction pooler" string. The app also finds it under `POSTGRES_URL` or a prefixed name like `STORAGE_URL`.

You don't need to create any tables. The app runs its migrations on first start.

## 3. Create the Vercel project
1. Sign up at vercel.com with GitHub, choose **Add New → Project** and import the repository. The defaults are
   right (framework Next.js, `npm run build`).
2. Under **Environment Variables**, add:

| Name | Value |
|---|---|
| `DATABASE_URL` | the pooled connection string from step 2 |
| `CAMERA_API_KEY` | a long random secret (see below) |
| `CRON_SECRET` | another long random secret (lets the daily demo reset run) |
| `DEMO_TIMEZONE` | your time zone, e.g. `America/Edmonton` |

Generate a secret with:
```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```
3. Click **Deploy**.

## 4. Check it
- Open `https://<your-app>.vercel.app/api/health`. It should say `{"ok":true,"driver":"postgres",...}`. If not,
  it says what's wrong and lists the database variable names it can see. Env vars only apply to deployments made
  after you add them, so redeploy after any change.
- When pasting secrets into Vercel, paste only the value (the part after `=`), with no quotes or spaces.
- Open the app. The first visit seeds the demo kitchen.
- Feed it live camera data from your machine:
  ```bash
  CAMERA_API_KEY=<the key you set> npm run simulate -- --url=https://<your-app>.vercel.app
  ```

## The daily reset
`vercel.json` schedules `GET /api/demo/reset` every day at 10:00 UTC, so the public demo always shows a fresh
"today". Vercel sends `CRON_SECRET` with the request automatically. To turn it off, remove the `crons` entry
(or don't set `CRON_SECRET`, in which case the endpoint refuses).

## Good to know
- There are no user accounts yet, so anyone with the link can log stock, edit items or reset the demo. That's fine
  for a portfolio demo. Add login before using it for a real store.
- Only requests with `CAMERA_API_KEY` can post camera detections.
