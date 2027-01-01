"use client";

import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { BOARD_SIZE, type Coord } from "@game-rules/battleship";

const COLS = "ABCDEFGHIJ";
const INDEXES = Array.from({ length: BOARD_SIZE }, (_, i) => i);
export const cellName = ({ row, col }: Coord) => `${COLS[col]}${row + 1}`;

const MOVES: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
export interface CellLook {
  /** Read after the cell name, e.g. "hit" or "carrier". */
  status: string;
  className: string;
  mark?: string;
  /** Renders a native disabled, non-interactive button; arrow keys skip such cells. */
  disabled?: boolean;
}

interface GridProps {
  label: string;
  look: (c: Coord) => CellLook;
  /** Click, Enter or Space on a cell. Without it the board is read-only. */
  onActivate?: (c: Coord) => void;
  /** The cell under the pointer or keyboard focus, for placement previews. */
  onPoint?: (c: Coord | null) => void;
  onDropShip?: (c: Coord, ship: string) => void;
  /** Extra keys, e.g. R to rotate; return true when handled. */
  onKey?: (key: string) => boolean;
}

/** A 10x10 board. One cell is tabbable at a time and arrow keys move between cells. */
export default function Grid({ label, look, onActivate, onPoint, onDropShip, onKey }: GridProps) {
  const [focus, setFocus] = useState<Coord>({ row: 0, col: 0 });
  const cells = useRef<(HTMLButtonElement | null)[]>([]);

  // If the focused cell becomes disabled (e.g. the cell just fired on), move the roving focus on.
  useEffect(() => {
    if (!look(focus).disabled) return;
    for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) {
      const c = { row: Math.floor(i / BOARD_SIZE), col: i % BOARD_SIZE };
      if (!look(c).disabled) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- relocate roving focus off a cell that just became disabled
        setFocus(c);
        cells.current[i]?.focus();
        return;
      }
    }
  }, [focus, look]);

  const stepTo = (c: Coord, step: [number, number]): Coord => {
    let next = { row: c.row + step[0], col: c.col + step[1] };
    while (next.row >= 0 && next.row < BOARD_SIZE && next.col >= 0 && next.col < BOARD_SIZE) {
      if (!look(next).disabled) return next;
      next = { row: next.row + step[0], col: next.col + step[1] };
    }
    return c;
  };

  const keyDown = (e: KeyboardEvent, c: Coord) => {
    const step = MOVES[e.key];
    if (step) {
      e.preventDefault();
      const next = stepTo(c, step);
      setFocus(next);
      onPoint?.(next);
      cells.current[next.row * BOARD_SIZE + next.col]?.focus();
    } else if (onKey?.(e.key)) {
      e.preventDefault();
    }
  };
  const drop = (e: DragEvent, c: Coord) => {
    e.preventDefault();
    onDropShip?.(c, e.dataTransfer.getData("text/plain"));
  };

  return (
    <div role="grid" aria-label={label} onMouseLeave={() => onPoint?.(null)}
      className="grid w-full max-w-[26rem] grid-cols-[1.25rem_repeat(10,minmax(0,1fr))] gap-px select-none">
      <div role="row" className="contents">
        <span role="columnheader" aria-hidden />
        {INDEXES.map(col => <span key={col} role="columnheader" className="text-center text-xs text-zinc-500">{COLS[col]}</span>)}
      </div>
      {INDEXES.map(row => (
        <div key={row} role="row" className="contents">
          <span role="rowheader" className="self-center text-right pr-1 text-xs text-zinc-500">{row + 1}</span>
          {INDEXES.map(col => {
            const c = { row, col };
            const { status, className, mark, disabled } = look(c);
            const focused = focus.row === row && focus.col === col;
            return (
              <div key={col} role="gridcell" className="aspect-square">
                <button type="button" ref={el => { cells.current[row * BOARD_SIZE + col] = el; }}
                  disabled={disabled} tabIndex={focused && !disabled ? 0 : -1} aria-label={`${cellName(c)}, ${status}`}
                  aria-disabled={disabled || !onActivate}
                  onClick={() => { if (!disabled) { setFocus(c); onActivate?.(c); } }}
                  onFocus={() => { setFocus(c); onPoint?.(c); }} onMouseEnter={() => onPoint?.(c)}
                  onKeyDown={e => keyDown(e, c)}
                  onDragOver={onDropShip ? e => { e.preventDefault(); onPoint?.(c); } : undefined}
                  onDrop={onDropShip ? e => drop(e, c) : undefined}
                  className={`w-full h-full rounded-sm text-xs font-bold flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow-400 ${disabled ? "cursor-default" : ""} ${className}`}>
                  {mark}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
