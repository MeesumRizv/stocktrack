import { handle, readBody } from "@/server/http";
import { setStoreName } from "@/server/repo";
import { settingsBody } from "@/server/validation";

/** PATCH /api/settings: rename the store. */
export async function PATCH(req: Request) {
  return handle(async () => {
    const { storeName } = await readBody(req, settingsBody);
    return { storeName: await setStoreName(storeName) };
  });
}
