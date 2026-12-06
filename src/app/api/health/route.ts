import { connection } from "next/server";
import { databaseEnvNames } from "@/server/db";
import { ping } from "@/server/repo";

/**
 * GET /api/health: is the database reachable? Handy after deploying.
 * On failure it names the likely setup problem (never secrets or hostnames),
 * because hosted logs aren't always at hand.
 */
export async function GET() {
  await connection();
  try {
    return Response.json(await ping());
  } catch (err) {
    console.error("[health]", err);
    // Variable names only (never values) so a missing or misnamed connection string is easy to spot.
    return Response.json({ ok: false, problem: diagnose(err), databaseEnvVars: databaseEnvNames() }, { status: 503 });
  }
}

function diagnose(err: unknown): string {
  const e = err as { message?: string; code?: string; cause?: { code?: string } };
  const code = e.code ?? e.cause?.code ?? "";
  const msg = e.message ?? "";
  if (msg.includes("DATABASE_URL is not set")) {
    return "DATABASE_URL is not set. Connect the Neon database in the Vercel Storage tab, then redeploy.";
  }
  if (code === "ENOENT" || msg.includes("meta/_journal.json")) {
    return "The SQL migrations folder is missing from the deployment.";
  }
  if (code === "28P01") return "The database rejected the username or password in DATABASE_URL.";
  if (code === "3D000") return "The database named in DATABASE_URL doesn't exist.";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "The database host in DATABASE_URL can't be found.";
  if (code === "ECONNREFUSED" || code === "ETIMEDOUT") return "Couldn't connect to the database server.";
  if (/ssl|certificate/i.test(msg)) return "The database connection failed an SSL check.";
  return `Database error${code ? ` (${code})` : ""}.`;
}
