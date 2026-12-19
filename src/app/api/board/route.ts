import { connection } from "next/server";
import { getBoard } from "@/lib/board";
import { errorResponse, json, rateLimit, readVisitor, withVisitorCookie } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  const visitor = readVisitor(request);
  const limited = rateLimit(visitor, "read");
  if (limited) return withVisitorCookie(limited, request, visitor);
  try {
    return withVisitorCookie(json(await getBoard()), request, visitor);
  } catch (error) {
    return withVisitorCookie(errorResponse(error), request, visitor);
  }
}
