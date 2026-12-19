import { connection } from "next/server";
import { getBoard } from "@/lib/board";
import { errorResponse, json, rateLimit } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  const limited = rateLimit(request, 120, 60_000);
  if (limited) return limited;
  try {
    return json(await getBoard());
  } catch (error) {
    return errorResponse(error);
  }
}
