import { Suspense } from "react";
import { connection } from "next/server";
import { Board } from "@/components/Board";
import { verifyAccessToken } from "@/lib/access";
import { getBoard } from "@/lib/board";

async function TokenBoard({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  if (!verifyAccessToken(token)) {
    return (
      <main className="page">
        <header className="hero">
          <p className="eyebrow">Hemma hos Jenny & Christian</p>
          <h1>Julknytkalas 2026</h1>
          <p className="lede">
            Länken verkar inte stämma. Be Jenny eller Christian skicka den fullständiga länken igen.
          </p>
        </header>
      </main>
    );
  }
  const board = await getBoard();
  return <Board initialBoard={board} accessToken={token} />;
}

export default function TokenPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="status">Hämtar julbordet…</p>
        </main>
      }
    >
      <TokenBoard params={params} />
    </Suspense>
  );
}
