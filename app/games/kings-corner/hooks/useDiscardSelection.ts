import { useState, type Dispatch, type SetStateAction } from "react";
import type { GameState } from "../lib/types";
import { findPairsAddingTo10 } from "../lib/validation";

type Pos = { row: number; col: number };

/** Click-to-discard during the cleared-grid phase: 10s clear alone, other cards clear in pairs summing to 10. */
export function useDiscardSelection(
  gameState: GameState | null,
  setGameState: Dispatch<SetStateAction<GameState | null>>,
) {
  const [selected, setSelected] = useState<Pos | null>(null);
  const [candidates, setCandidates] = useState<Pos[]>([]);

  const clear = () => {
    setSelected(null);
    setCandidates([]);
  };

  const discard = (positions: Pos[]) => {
    // Mutate from the latest state inside the updater, not a snapshot captured at click time.
    setGameState((prev) => {
      if (!prev || positions.some((p) => !prev.grid[p.row][p.col])) return prev;
      const grid = prev.grid.map((r) => [...r]);
      const removed = positions.map((p) => grid[p.row][p.col]!);
      positions.forEach((p) => { grid[p.row][p.col] = null; });
      return { ...prev, grid, discardPile: [...prev.discardPile, ...removed] };
    });
    clear();
  };

  const select = (gs: GameState, pos: Pos) => {
    setSelected(pos);
    setCandidates(
      findPairsAddingTo10(gs.grid)
        .filter((pair) => pair.some((p) => p.row === pos.row && p.col === pos.col))
        .flat()
        .filter((p) => p.row !== pos.row || p.col !== pos.col),
    );
  };

  const click = (row: number, col: number) => {
    if (!gameState || gameState.phase !== "cleared-grid") return;
    const cell = gameState.grid[row][col];
    if (!cell) return;
    const pos = { row, col };
    if (cell.rank === 10) return discard([pos]);
    // Face cards (11-13) can never pair to 10, so they are not selectable.
    if (cell.rank > 9) return;
    if (selected?.row === row && selected.col === col) return clear();
    const selectedCell = selected && gameState.grid[selected.row][selected.col];
    if (selected && selectedCell && selectedCell.rank + cell.rank === 10) return discard([selected, pos]);
    select(gameState, pos);
  };

  const isSelected = (row: number, col: number) => selected?.row === row && selected.col === col;
  const isPairCandidate = (row: number, col: number) => candidates.some((p) => p.row === row && p.col === col);
  // Derived from the same candidates select() computed, so the banner never rescans the grid.
  const hasPartner = candidates.length > 0;

  return { selected, click, clear, isSelected, isPairCandidate, hasPartner };
}