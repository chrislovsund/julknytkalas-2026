import { deleteItem, updateItem } from "@/lib/board";
import { errorResponse, json, rateLimit, readJson } from "@/lib/http";

export async function PATCH(request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const limited = rateLimit("item-write", 80, 60_000);
  if (limited) return limited;
  try {
    const { id } = await ctx.params;
    const body = await readJson(request);
    return json(await updateItem(id, body));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const limited = rateLimit("item-write", 80, 60_000);
  if (limited) return limited;
  try {
    const { id } = await ctx.params;
    return json(await deleteItem(id));
  } catch (error) {
    return errorResponse(error);
  }
}
