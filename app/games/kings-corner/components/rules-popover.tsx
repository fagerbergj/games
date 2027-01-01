import { useState } from "react";
import { usePopoverDismiss } from "../hooks/usePopoverDismiss";

function WinLossSection() {
  return (
    <>
      <h3 className="font-bold mt-4 mb-2 text-white">Win / loss</h3>
      <p className="text-xs">
        Win by filling every edge spot with its matching face card (Kings in the corners, Queens on the top and
        bottom edges, Jacks on the left and right edges) — centre cards do not matter. You lose when the drawn card
        has no legal spot (No Moves Available) or the deck runs out. On game over, Cheat reshuffles the deck and
        drawn card and is counted.
      </p>
    </>
  );
}

export default function RulesPopover() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { triggerRef, panelRef, requestClose } = usePopoverDismiss<HTMLButtonElement>(open, close);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="kings-corner-rules"
        aria-label="Rules"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm"
      >
        <span
          aria-hidden
          className="flex h-5 w-5 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-xs font-bold leading-none"
        >
          ?
        </span>
        Rules
      </button>

      {open && (
        <div
          ref={panelRef}
          id="kings-corner-rules"
          role="dialog"
          aria-label="Grid rules"
          className="absolute top-full right-0 mt-2 z-20 w-[min(430px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-zinc-900 border border-zinc-700 rounded-xl p-4 shadow-2xl text-left text-sm text-zinc-300"
        >
          <div className="flex items-center justify-between gap-4 mb-2">
            <h2 className="font-bold text-white">Grid Rules:</h2>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close rules"
              className="min-w-9 min-h-9 inline-flex items-center justify-center text-zinc-500 hover:text-zinc-200 text-lg leading-none"
            >
              &times;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              Corners (4 spots): <span className="text-red-400">Kings (K)</span>
            </div>
            <div>
              Top/Bottom edges (4 spots): <span className="text-pink-400">Queens (Q)</span>
            </div>
            <div>
              Left/Right edges (4 spots): <span className="text-purple-400">Jacks (J)</span>
            </div>
            <div>
              Center (4 spots): <span className="text-zinc-400">Any number card (A–10)</span>
            </div>
          </div>
          <p className="mt-2">
            Face-card spots count toward a win only with the matching face card. Number cards (A–10) can go in any
            empty spot — including temporarily on a face-card spot — and clear in pairs summing to 10 once the board
            is full.
          </p>

          <WinLossSection />

          <h3 className="font-bold mt-4 mb-2 text-white">Empty cells</h3>
          <div className="space-y-1 text-xs">
            <p>
              <span className="inline-block w-4 h-4 mr-2 align-[-2px] bg-green-700/50 border-2 border-dashed border-green-600/50" />
              Green — valid placement for the drawn card
            </p>
            <p>
              <span className="inline-block w-4 h-4 mr-2 align-[-2px] bg-blue-700/50 border-2 border-dashed border-blue-500/50" />
              Blue — restricted for this face card (or no card drawn)
            </p>
          </div>

          <h3 className="font-bold mt-4 mb-2 text-white">Placed-card rings</h3>
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-green-400">●</span> Winning face card
            </p>
            <p>
              <span className="text-amber-400">●</span> Blocking edge slot (clear in discard phase)
            </p>
            <p>
              <span className="text-red-500">●</span> Wrong face card
            </p>
          </div>

          <h3 className="font-bold mt-4 mb-2 text-white">Discard selection</h3>
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-sky-400">●</span> Selected card
            </p>
            <p>
              <span className="text-teal-300">●</span> Valid pair partner
            </p>
          </div>
          <p className="mt-2 text-xs text-zinc-500">Discard pairs summing to 10. 10s clear alone.</p>
        </div>
      )}
    </>
  );
}