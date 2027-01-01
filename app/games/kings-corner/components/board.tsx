import type { GameState } from "../lib/types";
import CardComponent from "./card";
import { isValidGridPosition } from "../lib/validation";
import { getCardHighlightClass, getGridPositionLabel } from "../lib/positions";

interface Props {
  gameState: GameState;
  isSelected: (row: number, col: number) => boolean;
  isPairCandidate: (row: number, col: number) => boolean;
  onCellClick: (row: number, col: number) => void;
}

function emptyCellClass(gameState: GameState, row: number, col: number): string {
  // Green strictly means "placeable now": playing phase, a drawn card, and a valid cell for it.
  const placeable =
    gameState.phase === "playing" &&
    !!gameState.drawnCard &&
    isValidGridPosition(gameState.drawnCard, gameState, row, col);
  return placeable
    ? "bg-green-700/50 border-2 border-dashed border-green-600/50 hover:bg-green-700"
    : "bg-blue-700/50 border-2 border-dashed border-blue-500/50";
}

export default function Board({ gameState, isSelected, isPairCandidate, onCellClick }: Props) {
  return (
    <div className="grid grid-cols-4 gap-1 bg-green-800 p-2 rounded-2xl border-4 border-green-900 justify-items-center select-none">
      {gameState.grid.map((row, rowIndex) =>
        row.map((cell, colIndex) => {
          // Exactly one ring per cell: discard selection takes precedence over the edge ring.
          const selected = isSelected(rowIndex, colIndex);
          const isCandidate = isPairCandidate(rowIndex, colIndex);
          const selectionClass = selected
            ? "ring-4 ring-sky-400"
            : isCandidate
              ? "ring-4 ring-teal-300 shadow-[0_0_12px_rgba(45,212,191,0.9)]"
              : "";
          const ringClass = selectionClass || getCardHighlightClass(cell, rowIndex, colIndex);
          // Tint the cell background (not a class appended after bg-zinc-100, whose
          // generated-order precedence is unreliable) so candidates read at a glance.
          // Gate the tint on not-selected too, so selection precedence holds for any caller.
          const backgroundClass = cell
            ? isCandidate && !selected
              ? "bg-teal-100"
              : "bg-zinc-100"
            : emptyCellClass(gameState, rowIndex, colIndex);
          return (
            <div
              key={`${rowIndex}-${colIndex}`}
              onClick={() => onCellClick(rowIndex, colIndex)}
              className={`
                w-20 h-28 rounded-md flex items-center justify-center relative overflow-hidden cursor-pointer transition-all
                ${backgroundClass}
                ${ringClass}
              `}
            >
              {cell ? (
                <CardComponent card={cell} />
              ) : (
                <span className="text-white/40 text-[10px] absolute bottom-1 left-1 right-1 text-center font-bold uppercase">
                  {getGridPositionLabel(rowIndex, colIndex)}
                </span>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}