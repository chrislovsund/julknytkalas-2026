import { createHash, timingSafeEqual } from "node:crypto";
import { json } from "./http";

const configuredToken = () => process.env.JULKNYTKALAS_LINK_TOKEN?.trim() ?? "";
const isPublished = () => (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";

export function isTokenRequired(): boolean {
  return configuredToken() !== "" || isPublished();
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function verifyAccessToken(candidate: string | null | undefined): boolean {
  const expected = configuredToken();
  if (expected === "") {
    return !isPublished();
  }
  if (!candidate) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}

export function requireBoardAccess(request: Request): Response | null {
  const candidate = request.headers.get("x-board-token");
  if (!verifyAccessToken(candidate)) {
    return json(
      { error: "Öppna den fullständiga familjelänken för att se eller ändra listan." },
      403,
    );
  }
  return null;
}
