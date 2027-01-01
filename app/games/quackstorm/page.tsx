"use client";

import { useQuackstorm } from "./hooks/useQuackstorm";
import { Choice, EndCard, Hud, River } from "./components";

export default function QuackstormPage() {
  const game = useQuackstorm();
  const isLastLevel = game.level >= game.levelCount;

  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 text-zinc-100">
      <header className="bg-zinc-900 border-b border-zinc-800 p-4">
        <div className="max-w-3xl lg:max-w-5xl mx-auto flex items-center justify-between">
          <h1 className="text-2xl font-bold text-amber-400">🦆 Quackstorm</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-400">Level {game.level} / {game.levelCount}</span>
            <button
              onClick={game.replay}
              className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm"
            >
              Restart
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl lg:max-w-5xl mx-auto w-full p-4 flex flex-col items-center lg:flex-row lg:items-start lg:gap-6">
        <div className="w-full max-w-[440px] shrink-0">
          <Hud hud={game.hud} />
          <div className="relative w-full select-none">
          <River {...game} />
          {game.phase === "choice" && (
            <Choice narrator={game.narrator} choice={game.choice} onPick={game.choose} />
          )}
          {(game.phase === "won" || game.phase === "lost") && (
            <EndCard
              won={game.phase === "won"}
              stars={game.stars}
              isLastLevel={isLastLevel}
              onReplay={game.replay}
              onNext={game.next}
            />
          )}
          </div>
        </div>

        <div className="mt-4 lg:mt-0 w-full max-w-[440px] lg:max-w-none lg:flex-1 bg-zinc-900 rounded-xl p-4 text-sm text-zinc-300">
          <h3 className="font-bold mb-2 text-white">How to play</h3>
          <ul className="space-y-1 text-zinc-400">
            <li>Drag left/right to aim, hold to fire one duckling every 0.5s.</li>
            <li>Lily-pad gates change the flock: <span className="text-green-400">×N</span> multiplies it, <span className="text-amber-400">÷2</span> halves it, <span className="text-green-400">+N</span> adds N, and <span className="text-red-400">−N</span> eats the first N ducklings of each toll arm, then passes the rest one for one. Openers are <span className="text-green-400">×3</span>–<span className="text-green-400">×4</span> vs <span className="text-red-400">−3</span>–<span className="text-red-400">−6</span>; <span className="text-red-400">−10</span> appears only on Level 5.</li>
            <li>Mystery eggs show <span className="text-violet-400">?</span> until first crossed, then reveal <span className="text-green-400">×2</span>, <span className="text-green-400">×3</span>, <span className="text-green-400">+5</span>, or <span className="text-amber-400">÷2</span> — never a <span className="text-red-400">−</span> toll.</li>
            <li>Pop geese before they reach the DANGER line — a goose that reaches the cannon ends the level.</li>
            <li>Fill the bread meter (from × gates) to fire the Big Mama (🦆) for a big splash.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
