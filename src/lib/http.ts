import { BoardError } from "./board";

const hits = new Map<string, { count: number; resetAt: number }>();

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
    },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof BoardError) {
    return json({ error: error.message }, error.status);
  }
  console.error(error);
  return json({ error: "Något gick fel. Försök igen." }, 500);
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "local";
}

export function rateLimit(request: Request, limit: number, windowMs: number): Response | null {
  const key = `${clientKey(request)}:${limit}:${windowMs}`;
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  current.count += 1;
  if (current.count > limit) {
    return json({ error: "För många ändringar just nu. Vänta en liten stund." }, 429);
  }
  return null;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 8_000) {
    throw new BoardError("Förfrågan är för stor", 413);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BoardError("Ogiltig förfrågan", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BoardError("Ogiltig förfrågan", 400);
  }
  return body as Record<string, unknown>;
}
