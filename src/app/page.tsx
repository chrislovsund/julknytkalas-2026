import { Suspense } from "react";
import { connection } from "next/server";
import { Board } from "@/components/Board";
import { getBoard } from "@/lib/board";

async function LiveBoard() {
  await connection();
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
