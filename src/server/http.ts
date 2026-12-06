import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { tzOffsetFor } from "@/lib/dates";

/** An error with an HTTP status and a message that's safe to show the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Runs a route handler body and turns errors into JSON responses: `{ error: "..." }`. */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const result = await fn();
    return result instanceof Response ? result : Response.json(result);
  } catch (err) {
    if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) {
      const issue = err.issues[0];
      const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
      return Response.json({ error: `${where}${issue?.message ?? "Invalid request"}` }, { status: 400 });
    }
    console.error("[api]", err);
    return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
  }
}

/** Parses a JSON body against a schema (400 on bad JSON or invalid fields). */
export async function readBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Body must be valid JSON.");
  }
  return schema.parse(raw);
}

/** Constant-time comparison of a provided secret with the expected one. */
export function secretMatches(provided: string | null | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Reads "Authorization: Bearer <token>" (or an "x-api-key" header). */
export function bearerToken(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return req.headers.get("x-api-key");
}

/** Viewer's UTC offset from `?tz=` (minutes, as from `Date#getTimezoneOffset`), else the store's default. */
export function tzFromUrl(req: Request): number {
  const raw = new URL(req.url).searchParams.get("tz");
  const n = raw === null ? NaN : Number(raw);
  return Number.isInteger(n) && Math.abs(n) <= 14 * 60 ? n : defaultTz();
}

/** The store's UTC offset from DEMO_TIMEZONE (e.g. "America/Edmonton"), or 0 (UTC) if unset or invalid. */
export function defaultTz(now: Date = new Date()): number {
  const zone = process.env.DEMO_TIMEZONE;
  if (!zone) return 0;
  try {
    return tzOffsetFor(zone, now);
  } catch {
    return 0;
  }
}
