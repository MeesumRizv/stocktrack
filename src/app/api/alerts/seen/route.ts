import { handle, readBody } from "@/server/http";
import { markAlertsSeen } from "@/server/repo";
import { seenAlertsBody } from "@/server/validation";

/** POST /api/alerts/seen: mark notification alerts as read. */
export async function POST(req: Request) {
  return handle(async () => {
    const { keys } = await readBody(req, seenAlertsBody);
    await markAlertsSeen(keys);
    return { ok: true };
  });
}
