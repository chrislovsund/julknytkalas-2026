import { BoardError } from "./board";

const MAX_BODY_BYTES = 8_000;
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

function pruneHits(now: number) {
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key);
  }
}

export function rateLimit(bucket: string, limit: number, windowMs: number): Response | null {
  const now = Date.now();
  pruneHits(now);
  const current = hits.get(bucket);
  if (!current || current.resetAt <= now) {
    hits.set(bucket, { count: 1, resetAt: now + windowMs });
    return null;
  }
  current.count += 1;
  if (current.count > limit) {
    return json({ error: "För många ändringar just nu. Vänta en liten stund." }, 429);
  }
  return null;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new BoardError("Förfrågan är för stor", 413);
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new BoardError("Ogiltig förfrågan", 400);
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new BoardError("Förfrågan är för stor", 413);
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new BoardError("Ogiltig förfrågan", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BoardError("Ogiltig förfrågan", 400);
  }
  return body as Record<string, unknown>;
}
