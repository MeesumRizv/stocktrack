import { connection } from "next/server";
import { handle } from "@/server/http";
import { ping } from "@/server/repo";

/** GET /api/health: is the database reachable? Handy after deploying. */
export async function GET() {
  await connection();
  return handle(() => ping());
}
