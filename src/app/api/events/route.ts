import { handle, readBody } from "@/server/http";
import { logManualEvent } from "@/server/repo";
import { manualEventBody } from "@/server/validation";

/** POST /api/events: a manual entry (received, wasted or produced). Returns the event and the updated item. */
export async function POST(req: Request) {
  return handle(async () => logManualEvent(await readBody(req, manualEventBody)));
}
