"use client"

import { useState } from "react";
import Link from "next/link";
import { useBlackjack } from "./hooks/useBlackjack";
import { isBlackjack } from "@game-rules/blackjack";
import DealerHand from "./components/dealer-hand";
import SeatPanel from "./components/seat-panel";
import RulesPanel from "./components/rules-panel";

// The dark gradient renders only ~13 distinct green levels across the felt, which band on OLED panels.
// Overlay-blended grey noise dithers the band edges without shifting the average colour.
const FELT_NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' stitchTiles='stitch'/%3E%3CfeColorMatrix values='.33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 0 1'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.3'/%3E%3C/svg%3E\")";
const FELT_BACKGROUND = {
  backgroundImage: `${FELT_NOISE}, radial-gradient(ellipse at center, #0f3d24 0%, #0a2c1a 60%, #071f12 100%)`,
  backgroundBlendMode: "overlay, normal",
};

export default function GamePage() {
  const {
    state, placeBet, setSeatCount, setHouseRules,
    hit, stand, double, split, surrender,
    takeInsurance, declineInsurance, takeEvenMoney,
    resetRound, resetSeatBankroll, buyBackIn, actions,
    deckCount, setDeckCount, justReshuffled,
    runningCount, trueCount, decksRemaining, lastCountedCard, countVisible, toggleCountVisible,
  } = useBlackjack(1);

  // Only one seat's count dialog open at a time, opened from whichever seat's trigger was pressed.
  const [countPopoverSeat, setCountPopoverSeat] = useState<number | null>(null);

  const { phase, seats, dealerHand, activeSeatIndex, houseRules } = state;
  const multiSeat = seats.length > 1;
  const dealerHasBlackjack = phase === "result" && isBlackjack(dealerHand);
  // No header reset: discarding a live hand silently forfeits it, so the only
  // reset is the New Round button in the seat's action zone at result.

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="bg-zinc-900 border-b border-zinc-800 p-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold text-green-400">Blackjack</h1>
          <Link
            href="/games/blackjack/multiplayer"
            className="border border-zinc-700 hover:border-zinc-500 rounded-full px-4 py-1.5 text-sm font-semibold text-zinc-200"
          >
            Multiplayer
          </Link>
        </div>
      </header>

      <main className={`flex-1 flex items-start justify-center ${multiSeat ? "p-3 sm:p-2" : "p-3"}`}>
        {/* min-h (not h) so the felt holds one stable height on desktop viewports without
            clipping the rare tallest case (3 seats, one split) -- that's left to overflow
            and scroll instead. Uncapped on mobile: there's no spare vertical budget there,
            so the page should flow and scroll like any normal page. */}
        <div
          data-testid="felt-table"
          className={`relative w-full max-w-6xl sm:min-h-[min(51.5rem,calc(100vh-4.5rem))] rounded-[2rem] sm:rounded-[2.5rem] border-4 sm:border-8 border-zinc-900 shadow-2xl px-3 sm:px-10 py-3 flex flex-col gap-2 ${multiSeat ? "sm:py-2 sm:gap-1.5" : "sm:py-4 sm:gap-3"}`}
          style={FELT_BACKGROUND}
        >
          {/* Fixed-height row regardless of phase -- the trigger pill itself is only
              actionable during betting, but its row never collapses/reappears. */}
          <div className="h-8 flex items-center justify-center">
            {phase === "betting" && (
              <RulesPanel
                rules={houseRules}
                seatCount={seats.length}
                deckCount={deckCount}
                onRulesChange={setHouseRules}
                onSeatCountChange={setSeatCount}
                onDeckCountChange={setDeckCount}
              />
            )}
          </div>

          {/* Dealer zone and status line render every phase (ghost cards / blank line while
              betting) so dealing in doesn't add ~150px and re-center the whole table. */}
          <DealerHand cards={dealerHand} />
          <p className="text-zinc-400 text-sm text-center h-5">
            {phase === "betting" && "Place your bets"}
            {phase === "insurance" && "Insurance — dealer shows an ace"}
            {phase === "playerTurns" && `${seats[activeSeatIndex]?.label ?? ""}'s turn`}
            {phase === "dealerTurn" && "Dealer's turn"}
            {phase === "result" && "Round over"}
          </p>

          <div className={`grid gap-4 pt-2 ${multiSeat ? "sm:gap-3 sm:pt-0 sm:grid-cols-2" : ""} ${seats.length >= 3 ? "lg:grid-cols-3" : ""} border-t border-white/10`}>
            {seats.map((seat, i) => (
              <SeatPanel
                key={seat.id}
                seat={seat}
                phase={phase}
                isActiveSeat={phase === "playerTurns" ? i === activeSeatIndex : true}
                actions={phase === "playerTurns" && i === activeSeatIndex ? actions : null}
                dealerUpCard={dealerHand[0]}
                dealerHasBlackjack={dealerHasBlackjack}
                houseRules={houseRules}
                trueCount={trueCount}
                onPlaceBet={amount => placeBet(i, amount)}
                onHit={hit} onStand={stand} onDouble={double} onSplit={split} onSurrender={surrender}
                onTakeInsurance={amount => takeInsurance(i, amount)}
                onDeclineInsurance={() => declineInsurance(i)}
                onTakeEvenMoney={() => takeEvenMoney(i)}
                onResetBankroll={() => resetSeatBankroll(i)}
                onBuyBackIn={() => buyBackIn(i)}
                onResetRound={i === 0 ? resetRound : undefined}
                runningCount={runningCount}
                decksRemaining={decksRemaining}
                lastCountedCard={lastCountedCard}
                countVisible={countVisible}
                onToggleCountVisible={toggleCountVisible}
                justReshuffled={justReshuffled}
                compact={multiSeat}
                countOpen={countPopoverSeat === i}
                onToggleCount={() => setCountPopoverSeat(s => (s === i ? null : i))}
                onCloseCount={() => setCountPopoverSeat(s => (s === i ? null : s))}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
