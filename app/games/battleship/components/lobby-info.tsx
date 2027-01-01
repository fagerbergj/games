"use client";

import { useId } from "react";
import { BOARD_SIZE, FLEET } from "@game-rules/battleship";

/** Compact How to Play and ship roster shown in the Battleship lobby, before a room is joined. */
export default function LobbyInfo() {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="w-full min-w-0 max-w-sm flex flex-col gap-3 bg-zinc-900/60 border border-zinc-800 rounded-xl px-4 py-3">
      <h2 id={titleId} className="text-sm font-bold text-zinc-100">How to play</h2>
      <ul className="list-disc pl-5 flex flex-col gap-1 text-sm text-zinc-400">
        <li>Place all {FLEET.length} ships on your {BOARD_SIZE}×{BOARD_SIZE} board. Your opponent cannot see them.</li>
        <li>Take turns firing at the enemy board. Sink all {FLEET.length} enemy ships to win.</li>
        <li>The host can turn on salvo: one shot per ship you still have afloat.</li>
      </ul>
      <h3 className="text-sm font-bold text-zinc-100">Your fleet</h3>
      <ul className="flex flex-col divide-y divide-zinc-800 text-sm">
        {FLEET.map(({ id, length }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 min-w-0">
            <span className="text-zinc-200">{id.charAt(0).toUpperCase() + id.slice(1)}</span>
            <span aria-hidden="true" className="flex gap-0.5">
              {Array.from({ length }, (_, i) => (
                <span key={i} className="inline-block h-3 w-3 rounded-[3px] bg-sky-500" />
              ))}
            </span>
            <span className="ml-auto text-zinc-500">{length} cells</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500">Ships may touch, but they cannot overlap or run off the board.</p>
    </section>
  );
}