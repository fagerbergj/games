"use client"

import { useState } from "react"
import type { Card, HouseRules, Seat, TablePhase } from "@game-rules/blackjack"
import PlayerHand from "./player-hand"
import ActionArea from "./action-area"
import BankrollTray from "./bankroll-tray"
import ChipStack from "./chip-stack"
import ResultBanner from "./result-banner"
import { formatMoney } from "../lib/money"

interface Actions {
  canHit: boolean
  canStand: boolean
  canDouble: boolean
  canSurrender: boolean
  splitOffered: boolean
  canSplit: boolean
  splitReason: string | null
}

interface Props {
  seat: Seat
  phase: TablePhase
  isActiveSeat: boolean
  actions: Actions | null
  dealerUpCard?: Card
  dealerHasBlackjack: boolean
  houseRules: HouseRules
  trueCount: number
  onPlaceBet: (amount: number) => void
  onHit: () => void
  onStand: () => void
  onDouble: () => void
  onSplit: () => void
  onSurrender: () => void
  onTakeInsurance: (amount: number) => void
  onDeclineInsurance: () => void
  onTakeEvenMoney: () => void
  onResetBankroll: () => void
  onBuyBackIn: () => void
  onResetRound?: () => void
  runningCount: number
  decksRemaining: number
  lastCountedCard?: { card: Card; delta: number }
  countVisible: boolean
  onToggleCountVisible: () => void
  justReshuffled: boolean
  countOpen: boolean
  onToggleCount: () => void
  onCloseCount: () => void
  /** Another player's seat at a multiplayer table: shown, but with none of its controls. */
  readOnly?: boolean
  /** Multi-seat table: slightly tighter padding/gaps so chip trays fit a 1280x800 viewport. */
  compact?: boolean
}

/** Funds reserved this round; at "result" the bankroll already includes settlement. */
function committedFunds(seat: Seat, phase: TablePhase): number {
  if (phase === "result") return 0;
  return seat.pendingBet + seat.hands.reduce((sum, h) => sum + h.bet, 0) + (seat.insurance?.bet ?? 0);
}

/** Only a live betting screen can stage a wager; a stale value must never leak into play. */
function displayedStagedWager(phase: TablePhase, pendingBet: number, stagedWager: number): number {
  return phase === "betting" && pendingBet === 0 ? stagedWager : 0;
}

const SETTLE_VARIANT: Record<string, "win" | "loss" | "push"> = {
  win: "win", blackjack: "win", "even-money": "win", loss: "loss", surrender: "loss", push: "push",
};

export default function SeatPanel({
  seat, phase, isActiveSeat, actions, dealerUpCard, dealerHasBlackjack, houseRules, trueCount,
  onPlaceBet, onHit, onStand, onDouble, onSplit, onSurrender,
  onTakeInsurance, onDeclineInsurance, onTakeEvenMoney, onResetBankroll, onBuyBackIn, onResetRound,
  runningCount, decksRemaining, lastCountedCard, countVisible, onToggleCountVisible, justReshuffled,
  countOpen, onToggleCount, onCloseCount, readOnly = false, compact = false,
}: Props) {
  const committed = committedFunds(seat, phase);
  const [stagedWager, setStagedWager] = useState(0);
  const staged = displayedStagedWager(phase, seat.pendingBet, stagedWager);

  return (
    <div className={`bg-white/5 border rounded-2xl p-3 flex flex-col items-center ${compact ? "gap-2 sm:gap-1.5 sm:p-2.5" : "gap-2 sm:p-4"} ${isActiveSeat ? "border-yellow-500" : "border-white/10"}`}>
      <div className="flex items-center justify-between w-full gap-2">
        <span className="text-zinc-200 text-sm font-semibold uppercase tracking-wide">{seat.label}</span>
        <BankrollTray bankroll={seat.bankroll} committed={committed} staged={staged} />
      </div>

      {/* Betting reserves the same card-row footprint a dealt hand will use (ghost cards,
          same as the dealer zone) -- keeps the felt one height instead of growing ~170px
          when cards land. */}
      {seat.hands.length > 0 ? (
        <div className="w-full flex flex-wrap gap-3 justify-center items-center">
          {seat.hands.map((h, i) => (
            <div key={h.id} className="flex flex-col items-center gap-2">
              <PlayerHand
                cards={h.cards}
                title={seat.hands.length > 1 ? `Hand ${i + 1}` : undefined}
                active={isActiveSeat && seat.activeHandIndex === i && phase === "playerTurns"}
              />
              {/* Wager stays visible from deal through settlement, attributed to this hand's own column. */}
              <ChipStack amount={h.bet} showTotal variant={h.result ? (SETTLE_VARIANT[h.result.result] ?? "neutral") : "neutral"} />
              {h.result && <ResultBanner result={h.result} dealerHasBlackjack={dealerHasBlackjack} />}
            </div>
          ))}
        </div>
      ) : phase === "betting" ? (
        <div className="w-full flex flex-wrap gap-3 justify-center items-center">
          <PlayerHand cards={[]} />
        </div>
      ) : null}

      <div data-testid="action-zone" className="min-h-[3rem] w-full flex flex-col items-center justify-center gap-2">
        {readOnly ? (
          phase === "betting" && (
            <p className="text-zinc-500 text-xs">{seat.pendingBet > 0 ? `Bet ${formatMoney(seat.pendingBet)}` : "Choosing a bet…"}</p>
          )
        ) : <ActionArea
          seat={seat}
          phase={phase}
          isActiveSeat={isActiveSeat}
          actions={actions}
          dealerUpCard={dealerUpCard}
          houseRules={houseRules}
          trueCount={trueCount}
          onPlaceBet={onPlaceBet}
          onStagedWagerChange={setStagedWager}
          onHit={onHit} onStand={onStand} onDouble={onDouble} onSplit={onSplit} onSurrender={onSurrender}
          onTakeInsurance={onTakeInsurance} onDeclineInsurance={onDeclineInsurance} onTakeEvenMoney={onTakeEvenMoney}
          onBuyBackIn={onBuyBackIn}
          onResetRound={onResetRound}
          runningCount={runningCount}
          decksRemaining={decksRemaining}
          lastCountedCard={lastCountedCard}
          countVisible={countVisible}
          onToggleCountVisible={onToggleCountVisible}
          justReshuffled={justReshuffled}
          countOpen={countOpen}
          onToggleCount={onToggleCount}
          onCloseCount={onCloseCount}
          compact={compact}
        />}
      </div>

      {!readOnly && phase === "result" && seat.bankroll <= 0 && (
        <button type="button" onClick={onResetBankroll}
          className="min-h-11 flex items-center bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold py-2 px-4 rounded-lg">
          Reset Bankroll
        </button>
      )}
    </div>
  )
}
