import { Suspense } from "react";
import { connection } from "next/server";
import { Board } from "@/components/Board";
import { isTokenRequired } from "@/lib/access";
import { getBoard } from "@/lib/board";

async function LiveBoard() {
  await connection();
  if (isTokenRequired()) {
    return (
      <main className="page">
        <header className="hero">
          <p className="eyebrow">Hemma hos Jenny & Christian</p>
          <h1>Julknytkalas 2026</h1>
          <p className="lede">
            Den här listan öppnas via den fullständiga länken som delats i familjen.
          </p>
        </header>
      </main>
    );
  }
  const board = await getBoard();
  return <Board initialBoard={board} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="status">Hämtar julbordet…</p>
        </main>
      }
    >
      <LiveBoard />
    </Suspense>
  );
}
