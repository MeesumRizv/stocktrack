import { handle, readBody } from "@/server/http";
import { updateItem } from "@/server/repo";
import { updateItemBody } from "@/server/validation";

/** PATCH /api/items/:id: edit an item's settings. Returns the updated item. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/items/[id]">) {
  return handle(async () => {
    const { id } = await ctx.params;
    return { item: await updateItem(id, await readBody(req, updateItemBody)) };
  });
}
