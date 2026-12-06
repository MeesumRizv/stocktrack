import { connection } from "next/server";
import { toDateKey } from "@/lib/dates";
import { handle } from "@/server/http";
import { exportAll } from "@/server/repo";

/** GET /api/export: download every item and every event as JSON. */
export async function GET() {
  await connection();
  return handle(async () => {
    const data = await exportAll();
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="stocktrack-${toDateKey(new Date())}.json"`,
      },
    });
  });
}
