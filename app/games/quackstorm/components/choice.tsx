"use client";

import type { GateOp } from "@game-rules/quackstorm";

interface ChoiceProps {
  narrator: string;
  choice: { label: string; op: GateOp }[];
  onPick: (index: 0 | 1) => void;
}

function choiceColor(op: GateOp): string {
  switch (op.kind) {
    case "sub": return "#dc2626";
    case "div": return "#d97706";
    case "add":
    case "mul": return "#16a34a";
  }
}

/** Ultra-short cues only: the gate badge says the operation, the cue says
 * what it feels like. (Openers are `mul` vs `sub`; `add`/`div` cover the
 * exhaustive `GateOp` switch.) */
function choiceCue(op: GateOp): string {
  switch (op.kind) {
    case "sub": return `Costs ${op.value} · angry ducks`;
    case "div": return op.value === 2 ? "Halves your flock" : `Divides by ${op.value}`;
    case "add": return `+${op.value} ducklings`;
    case "mul":
      if (op.value === 2) return "Double your flock";
      if (op.value === 3) return "Triple your flock";
      if (op.value === 4) return "Quadruple your flock";
      return `Grow ×${op.value}`;
  }
}

/** The over-the-top fake-ad opener: two giant gates, one smug narrator. */
export default function Choice({ narrator, choice, onPick }: ChoiceProps) {
  return (
    <div className="absolute inset-0 rounded-b-xl bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-6 p-6 text-center select-none">
      <p className="text-amber-300 font-semibold italic text-lg leading-snug">“{narrator}”</p>
      <div className="flex gap-4 w-full max-w-xs">
        {choice.map((g, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2">
            <button
              onClick={() => onPick(i as 0 | 1)}
              className="w-full aspect-square rounded-2xl text-4xl font-black text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
              style={{ backgroundColor: choiceColor(g.op) }}
            >
              {g.label}
            </button>
            <p className="text-zinc-300 text-xs leading-snug">{choiceCue(g.op)}</p>
          </div>
        ))}
      </div>
      <p className="text-zinc-300 text-sm">Drag to aim · hold to fire</p>
    </div>
  );
}