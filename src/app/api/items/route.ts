import { requireBoardAccess } from "@/lib/access";
import { createItem } from "@/lib/board";
import { errorResponse, json, rateLimit, readJson, readVisitor, withVisitorCookie } from "@/lib/http";

export async function POST(request: Request) {
  const denied = requireBoardAccess(request);
  if (denied) return denied;
  const visitor = readVisitor(request);
  const limited = rateLimit(visitor, "write");
  if (limited) return withVisitorCookie(limited, request, visitor);
  try {
    const body = await readJson(request);
    return withVisitorCookie(json(await createItem(body), 201), request, visitor);
  } catch (error) {
    return withVisitorCookie(errorResponse(error), request, visitor);
  }
}
