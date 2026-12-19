import { requireBoardAccess } from "@/lib/access";
import { deleteItem, updateItem } from "@/lib/board";
import { errorResponse, json, rateLimit, readJson, readVisitor, withVisitorCookie } from "@/lib/http";

export async function PATCH(request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const denied = requireBoardAccess(request);
  if (denied) return denied;
  const visitor = readVisitor(request);
  const limited = rateLimit(visitor, "write");
  if (limited) return withVisitorCookie(limited, request, visitor);
  try {
    const { id } = await ctx.params;
    const body = await readJson(request);
    return withVisitorCookie(json(await updateItem(id, body)), request, visitor);
  } catch (error) {
    return withVisitorCookie(errorResponse(error), request, visitor);
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const denied = requireBoardAccess(request);
  if (denied) return denied;
  const visitor = readVisitor(request);
  const limited = rateLimit(visitor, "write");
  if (limited) return withVisitorCookie(limited, request, visitor);
  try {
    const { id } = await ctx.params;
    return withVisitorCookie(json(await deleteItem(id)), request, visitor);
  } catch (error) {
    return withVisitorCookie(errorResponse(error), request, visitor);
  }
}
