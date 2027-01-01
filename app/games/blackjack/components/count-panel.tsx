"use client"
import { rankLabel, countMeaning, type Card } from "@game-rules/blackjack"

interface Props {
  runningCount: number
  trueCountValue: number
  decksLeft: number
  lastCountedCard?: { card: Card; delta: number }
  visible: boolean
  onToggle: () => void
  onClose: () => void
  justReshuffled: boolean
}

export default function CountPanel({
  runningCount, trueCountValue, decksLeft, lastCountedCard, visible, onToggle, onClose, justReshuffled,
}: Props) {
  return (
    <div className="text-xs bg-zinc-900/95 border border-white/10 rounded-lg px-3 py-2 w-full max-w-xs shadow-2xl">
      <div className="flex items-center justify-between gap-3">
        <span className="text-zinc-400 font-semibold">Card count (Hi-Lo)</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onToggle} className="text-zinc-400 hover:text-zinc-200 underline">
            {visible ? "Hide" : "Reveal"}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card count"
            className="text-zinc-500 hover:text-zinc-200 text-lg leading-none px-1"
          >
            &times;
          </button>
        </div>
      </div>

      {justReshuffled && <p className="mt-1 text-yellow-400">Shoe reshuffled — count reset.</p>}

      {visible ? (
        <div className="mt-1 space-y-0.5 text-zinc-300">
          {lastCountedCard && (
            <p>
              Last card: {rankLabel(lastCountedCard.card.rank)} ={" "}
              {lastCountedCard.delta > 0 ? "+1" : lastCountedCard.delta === 0 ? "0" : "-1"}
            </p>
          )}
          <p>Running count: {runningCount}</p>
          <p>Decks remaining: {decksLeft.toFixed(1)}</p>
          <p>
            True count: {runningCount} ÷ {decksLeft.toFixed(1)} ≈ {trueCountValue}
          </p>
          <p className="text-zinc-400 italic">{countMeaning(trueCountValue)}</p>
        </div>
      ) : (
        <p className="mt-1 text-zinc-500 italic">Hidden — count it yourself, then reveal to check.</p>
      )}
    </div>
  )
}
