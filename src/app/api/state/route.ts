import { connection } from "next/server";
import { handle, tzFromUrl } from "@/server/http";
import { getState } from "@/server/repo";

/** GET /api/state?tz=<minutes>: items, the last 8 days of events, read alerts and store name. */
export async function GET(req: Request) {
  await connection();
  return handle(() => getState(new Date(), tzFromUrl(req)));
}
