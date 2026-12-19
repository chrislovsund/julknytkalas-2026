import { createItem } from "@/lib/board";
import { errorResponse, json, rateLimit, readJson } from "@/lib/http";

export async function POST(request: Request) {
  const limited = rateLimit(request, 40, 60_000);
  if (limited) return limited;
  try {
    const body = await readJson(request);
    return json(await createItem(body), 201);
  } catch (error) {
    return errorResponse(error);
  }
}
