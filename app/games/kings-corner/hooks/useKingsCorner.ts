import { useState, useCallback } from "react";
import { createDeck, drawCard, shuffle } from "../lib/deck";
import { isValidGridPosition, areEdgesComplete } from "../lib/validation";
import { GameState, Card } from "../lib/types";

function canPlaceAnywhere(card: Card, grid: (Card | null)[][]): boolean {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (isValidGridPosition(card, { grid } as GameState, r, c)) return true;
    }
  }
  return false;
}

/** Draw the next card from `deck` (mutated by the draw) and decide the phase from it.
 *  `emptyPhase` applies when the deck runs out; `okPhase` when the card is playable
 *  (null keeps the current phase). An unplaceable card always ends the game. */
function drawNextCard(
  deck: Card[],
  grid: (Card | null)[][],
  emptyPhase: "cleared-grid" | "gameover",
  okPhase: GameState["phase"] | null,
): { deck: Card[]; drawnCard: Card | undefined; phase?: GameState["phase"] } {
  const nextCard = drawCard(deck);
  if (!nextCard) return { deck, drawnCard: undefined, phase: emptyPhase };
  if (!canPlaceAnywhere(nextCard, grid)) return { deck, drawnCard: nextCard, phase: "gameover" };
  return { deck, drawnCard: nextCard, ...(okPhase ? { phase: okPhase } : {}) };
}

export function useKingsCorner() {
  const [gameState, setGameState] = useState<GameState | null>(null);

  const initializeGame = useCallback(() => {
    const deck = createDeck();
    const initialGrid: (Card | null)[][] = Array(4).fill(null).map(() => Array(4).fill(null));
    const firstCard = drawCard(deck);

    setGameState({
      id: `game-${Date.now()}`,
      players: [{ id: "player-1", name: "Player", hand: [], score: 0 }],
      deck,
      discardPile: [],
      currentTurn: 0,
      cheatCount: 0,
      phase: firstCard && !canPlaceAnywhere(firstCard, initialGrid) ? "gameover" : "playing",
      grid: initialGrid,
      drawnCard: firstCard,
    });
  }, []);

  const playCard = useCallback(
    (row: number, col: number) => {
      if (!gameState || !gameState.drawnCard) return;
      const card = gameState.drawnCard;
      if (!isValidGridPosition(card, gameState, row, col)) return;

      const newGrid = gameState.grid.map((r) => [...r]);
      newGrid[row][col] = card;

      if (areEdgesComplete(newGrid)) {
        setGameState((prev) => prev ? { ...prev, grid: newGrid, drawnCard: undefined, phase: "won" } : null);
        return;
      }

      const gridFull = newGrid.every((r) => r.every((cell) => cell !== null));
      if (gridFull) {
        setGameState((prev) => prev ? { ...prev, grid: newGrid, drawnCard: undefined, phase: "cleared-grid" } : null);
        return;
      }

      const next = drawNextCard([...gameState.deck], newGrid, "cleared-grid", null);
      setGameState((prev) => prev ? { ...prev, grid: newGrid, ...next } : null);
    },
    [gameState]
  );

  const cheat = useCallback(() => {
    setGameState((prev) => {
      if (!prev) return null;
      const next = drawNextCard(
        shuffle([...prev.deck, ...(prev.drawnCard ? [prev.drawnCard] : [])]),
        prev.grid,
        "gameover",
        "playing",
      );
      return { ...prev, ...next, cheatCount: prev.cheatCount + 1 };
    });
  }, []);

  const resumePlaying = useCallback(() => {
    setGameState((prev) => {
      if (!prev) return null;
      return { ...prev, ...drawNextCard([...prev.deck], prev.grid, "gameover", "playing") };
    });
  }, []);

  return {
    gameState,
    setGameState,
    initializeGame,
    playCard,
    resumePlaying,
    cheat,
  };
}
