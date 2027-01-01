"use client";

import { useState, useEffect, useCallback, type RefObject } from "react";
import type { Card, GameState } from "./lib/types";
import { useKingsCorner } from "./hooks/useKingsCorner";
import { useDiscardSelection } from "./hooks/useDiscardSelection";
import { usePopoverDismiss } from "./hooks/usePopoverDismiss";
import CardComponent from "./components/card";
import Board from "./components/board";
import PileCounters from "./components/pile-counters";
import CardPlacementHint from "./components/placement-hint";
import { GameOverDialog, WonDialog } from "./components/end-dialogs";
import { getCardSymbol } from "./lib/deck";
import { findPairsAddingTo10 } from "./lib/validation";
import type { GameState } from "./lib/types";

function ClearedGridBanner({ gameState, selected }: { gameState: GameState; selected: { row: number; col: number } | null }) {
  const cardsRemaining = gameState.grid.flat().filter(Boolean).length;
  const selectedCard = selected ? gameState.grid[selected.row][selected.col] : undefined;
  const hasDiscardable = findPairsAddingTo10(gameState.grid).length > 0;
  return (
    <div className="text-green-400 font-bold mt-2">
      <p>
        Grid full — {cardsRemaining} card{cardsRemaining === 1 ? "" : "s"} remaining · Deck:{" "}
        {gameState.deck.length}. Discard pairs summing to 10 (10s clear alone).
      </p>
      {selectedCard && selectedCard.rank >= 1 && selectedCard.rank <= 9 ? (
        <p>
          {getCardSymbol(selectedCard.rank)} selected — click a {getCardSymbol(10 - selectedCard.rank)} to discard
          both, or click it again to deselect
        </p>
      ) : !hasDiscardable ? (
        <p>No pairs left — use Done Discarding to continue</p>
      ) : (
        <p>Click a card to discard (10s auto, others need a pair)</p>
      )}
    </div>
  );
}

function GridRules() {
  return (
    <div className="bg-zinc-800 rounded-xl p-4 text-sm text-zinc-300">
      <h3 className="font-bold mb-2 text-white">Grid Rules:</h3>
      <div className="grid grid-cols-2 gap-2">
        <div>Corners (4 spots): <span className="text-red-400">Kings (K)</span></div>
        <div>Top/Bottom edges (4 spots): <span className="text-pink-400">Queens (Q)</span></div>
        <div>Left/Right edges (4 spots): <span className="text-purple-400">Jacks (J)</span></div>
        <div>Center (4 spots): <span className="text-zinc-400">Any number card (A–10)</span></div>
      </div>
      <p className="mt-2">
        Face-card spots count toward a win only with the matching face card. Number cards (A–10) can go in any
        empty spot — including temporarily on a face-card spot — and clear in pairs summing to 10 once the board
        is full.
      </p>
      <div className="mt-2 text-xs text-zinc-500">
        <span className="text-green-400">●</span> Winning face card | <span className="text-amber-400">●</span>{' '}
        Blocking edge slot (clear in discard phase) | <span className="text-red-500">●</span> Wrong face card
      </div>
    </div>
  );
}

export default function GamePage() {
  const { gameState, setGameState, initializeGame, playCard, resumePlaying, cheat } = useKingsCorner();
  const discard = useDiscardSelection(gameState, setGameState);
  // The pin is keyed to the card it was set on, so drawing the next card unpins without an effect.
  const [pinnedHintCardId, setPinnedHintCardId] = useState<string | null>(null);

  useEffect(() => { initializeGame(); }, [initializeGame]);

  const drawnCard = gameState?.drawnCard;
  const hintPinned = drawnCard !== undefined && pinnedHintCardId === drawnCard.id;
  const closeHint = useCallback(() => setPinnedHintCardId(null), []);
  const { triggerRef, panelRef, requestClose } = usePopoverDismiss<HTMLButtonElement>(hintPinned, closeHint);

  const handleReset = () => {
    initializeGame();
    discard.clear();
  };

  if (!gameState) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-zinc-400">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 text-zinc-100">
      {gameState.phase === "gameover" && <GameOverDialog gameState={gameState} onReset={handleReset} onCheat={cheat} />}
      {gameState.phase === "won" && <WonDialog cheatCount={gameState.cheatCount} onReset={handleReset} />}
      <header className="bg-zinc-900 border-b border-zinc-800 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <h1 className="text-2xl font-bold text-yellow-400">Kings Corner</h1>
          <button
            onClick={handleReset}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm"
          >
            New Game
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-4">
        <div className="text-center mb-6">
          <PileCounters gameState={gameState} />
          {gameState.phase === "cleared-grid" && (
            <ClearedGridBanner gameState={gameState} selected={discard.selected} />
          )}
        </div>

        <div className="flex flex-col items-center gap-6">
          <Board
            gameState={gameState}
            isSelected={discard.isSelected}
            isPairCandidate={discard.isPairCandidate}
            onCellClick={(row, col) => (drawnCard ? playCard(row, col) : discard.click(row, col))}
          />

          {drawnCard && (
            <DrawnCardSection
              drawnCard={drawnCard}
              gameState={gameState}
              hintPinned={hintPinned}
              triggerRef={triggerRef}
              panelRef={panelRef}
              onToggleHint={() => setPinnedHintCardId(hintPinned ? null : drawnCard.id)}
              onCloseHint={requestClose}
            />
          )}

          {gameState.phase === "cleared-grid" && (
            <button
              onClick={() => {
                discard.clear();
                resumePlaying();
              }}
              className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
            >
              Done Discarding
            </button>
          )}

          <GridRules />
        </div>
      </main>
    </div>
  );
}

function DrawnCardSection({
  drawnCard,
  gameState,
  hintPinned,
  triggerRef,
  panelRef,
  onToggleHint,
  onCloseHint,
}: {
  drawnCard: Card;
  gameState: GameState;
  hintPinned: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  onToggleHint: () => void;
  onCloseHint: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <p className="text-zinc-400 text-sm">Click a grid cell to place this card</p>
      <div className="relative">
        <CardComponent card={drawnCard} />
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={hintPinned}
          aria-label="Placement hint"
          onClick={onToggleHint}
          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-zinc-700 hover:bg-zinc-500 text-zinc-300 text-xs flex items-center justify-center leading-none"
        >
          ?
        </button>
        {hintPinned && (
          <div
            ref={panelRef}
            className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-20 max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-y-auto"
          >
            <CardPlacementHint card={drawnCard} gameState={gameState} onClose={onCloseHint} />
          </div>
        )}
      </div>
    </div>
  );
}
