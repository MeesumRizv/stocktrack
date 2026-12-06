import { connection } from "next/server";
import { tzOffsetFor } from "@/lib/dates";
import { bearerToken, handle, HttpError, readBody, secretMatches } from "@/server/http";
import { resetDemo } from "@/server/repo";
import { resetBody } from "@/server/validation";

/** POST /api/demo/reset: the Settings page button. Body: { tz } (the viewer's UTC offset in minutes). */
export async function POST(req: Request) {
  return handle(async () => {
    const { tz } = await readBody(req, resetBody);
    return resetDemo(new Date(), tz ?? 0);
  });
}

/**
 * GET /api/demo/reset: for a scheduled job (Vercel Cron) that keeps the public demo fresh.
 * Needs `Authorization: Bearer $CRON_SECRET`. Uses DEMO_TIMEZONE (e.g. "America/Edmonton") for times.
 */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret) throw new HttpError(503, "Scheduled reset isn't set up (CRON_SECRET is missing).");
    if (!secretMatches(bearerToken(req), secret)) throw new HttpError(401, "Not authorized.");
    const now = new Date();
    const tz = process.env.DEMO_TIMEZONE ? tzOffsetFor(process.env.DEMO_TIMEZONE, now) : 0;
    await resetDemo(now, tz);
    return { ok: true, resetAt: now.toISOString() };
  });
}
