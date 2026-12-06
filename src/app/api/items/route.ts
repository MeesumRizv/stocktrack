import { handle, readBody } from "@/server/http";
import { addItem } from "@/server/repo";
import { newItemBody } from "@/server/validation";

/** POST /api/items: add a new item, optionally with a first delivery or batch. */
export async function POST(req: Request) {
  return handle(async () => {
    const { item, initialQty } = await readBody(req, newItemBody);
    return Response.json(await addItem(item, initialQty), { status: 201 });
  });
}
