import { BoardError } from "./board";

const MAX_BODY_BYTES = 8_000;
const MAX_BUCKETS = 4_000;
const VISITOR_COOKIE = "jk_vid";
const hits = new Map<string, { count: number; resetAt: number }>();

export type Visitor = {
  id: string;
  fresh: boolean;
};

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

export function readVisitor(request: Request): Visitor {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)jk_vid=([A-Za-z0-9-]{8,80})/);
  if (match) return { id: match[1], fresh: false };
  return { id: crypto.randomUUID(), fresh: true };
}

export function withVisitorCookie(response: Response, request: Request, visitor: Visitor): Response {
  if (!visitor.fresh) return response;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append(
    "set-cookie",
    `${VISITOR_COOKIE}=${visitor.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`,
  );
  return response;
}

function pruneHits(now: number) {
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key);
  }
  if (hits.size <= MAX_BUCKETS) return;
  const overflow = hits.size - MAX_BUCKETS;
  let removed = 0;
  for (const key of hits.keys()) {
    hits.delete(key);
    removed += 1;
    if (removed >= overflow) break;
  }
}

function hit(bucket: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  pruneHits(now);
  const current = hits.get(bucket);
  if (!current || current.resetAt <= now) {
    hits.set(bucket, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

export function rateLimit(visitor: Visitor, kind: "read" | "write"): Response | null {
  const windowMs = 60_000;
  const visitorLimit = kind === "read" ? 90 : 40;
  const globalLimit = kind === "read" ? 4_000 : 300;
  const visitorBlocked = hit(`${kind}:${visitor.id}`, visitorLimit, windowMs);
  const globalBlocked = hit(`${kind}:global`, globalLimit, windowMs);
  if (visitorBlocked || globalBlocked) {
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
