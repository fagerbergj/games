"use client";

import { useQuackstorm } from "./hooks/useQuackstorm";
import { Choice, EndCard, HowToPlay, Hud, River } from "./components";

export default function QuackstormPage() {
  const game = useQuackstorm();
  const isLastLevel = game.level >= game.levelCount;

  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 text-zinc-100 select-none">
      <header className="bg-zinc-900 border-b border-zinc-800 p-3 sm:p-4">
        <div className="relative max-w-3xl lg:max-w-5xl mx-auto flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-bold text-amber-400 whitespace-nowrap shrink-0">🦆 Quackstorm</h1>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="text-sm text-zinc-400 whitespace-nowrap shrink-0">Level {game.level} / {game.levelCount}</span>
            <HowToPlay />
            <button
              onClick={game.replay}
              className="bg-zinc-800 hover:bg-zinc-700 text-white px-3 sm:px-4 py-2 rounded-lg text-sm shrink-0"
            >
              Restart
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full p-4 flex flex-col items-center">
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
                clearSteps={game.clearSteps}
                onReplay={game.replay}
                onNext={game.next}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}