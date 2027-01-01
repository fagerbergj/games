import { render } from "@testing-library/react";
import Board from "../components/board";
import type { GameState, Card } from "../lib/types";

const card = (rank: number, id: string): Card => ({ id, suit: "spades", rank, faceUp: true });

function makeState(drawnCard?: Card, phase: GameState["phase"] = "playing"): GameState {
  return {
    id: "1",
    players: [{ id: "p1", name: "P1", hand: [], score: 0 }],
    deck: [],
    discardPile: [],
    currentTurn: 0,
    phase,
    cheatCount: 0,
    grid: Array(4).fill(null).map(() => Array(4).fill(null)),
    drawnCard,
  };
}

function cells(container: HTMLElement): HTMLElement[] {
  return Array.from(container.firstElementChild!.children) as HTMLElement[];
}

const noSelection = () => false;

describe("Board empty-cell highlighting", () => {
  it("highlights every empty cell green for a number card (placeable anywhere)", () => {
    const { container } = render(
      <Board gameState={makeState(card(5, "five"))} isSelected={noSelection} isPairCandidate={noSelection} onCellClick={() => {}} />,
    );
    expect(cells(container)).toHaveLength(16);
    for (const cell of cells(container)) {
      expect(cell.className).toContain("bg-green-700/50");
    }
  });

  it("highlights only the 4 corners green for a King", () => {
    const { container } = render(
      <Board gameState={makeState(card(13, "king"))} isSelected={noSelection} isPairCandidate={noSelection} onCellClick={() => {}} />,
    );
    const cornerIndexes = new Set([0, 3, 12, 15]);
    cells(container).forEach((cell, index) => {
      expect(cell.className).toContain(cornerIndexes.has(index) ? "bg-green-700/50" : "bg-blue-700/50");
    });
  });

  it("highlights nothing green when there is no drawn card", () => {
    const { container } = render(
      <Board gameState={makeState(undefined, "cleared-grid")} isSelected={noSelection} isPairCandidate={noSelection} onCellClick={() => {}} />,
    );
    for (const cell of cells(container)) {
      expect(cell.className).toContain("bg-blue-700/50");
      expect(cell.className).not.toContain("bg-green-700/50");
    }
  });
});

describe("Board discard selection rings", () => {
  it("shows the selection ring instead of the edge ring on the selected cell", () => {
    const state = makeState(undefined, "cleared-grid");
    state.grid[0][0] = card(13, "king"); // would otherwise get the green edge ring
    const { container } = render(
      <Board
        gameState={state}
        isSelected={(row, col) => row === 0 && col === 0}
        isPairCandidate={noSelection}
        onCellClick={() => {}}
      />,
    );
    const selected = cells(container)[0];
    expect(selected.className).toContain("ring-4");
    expect(selected.className).toContain("ring-sky-400");
    expect(selected.className).not.toContain("ring-yellow-300");
    expect(selected.className).not.toContain("ring-green-400");
  });

  it("shows the candidate ring instead of the blocking ring on a pair candidate", () => {
    const state = makeState(undefined, "cleared-grid");
    state.grid[0][1] = card(5, "five"); // would otherwise get the amber blocking ring
    const { container } = render(
      <Board
        gameState={state}
        isSelected={noSelection}
        isPairCandidate={(row, col) => row === 0 && col === 1}
        onCellClick={() => {}}
      />,
    );
    const candidate = cells(container)[1];
    expect(candidate.className).toContain("ring-4");
    expect(candidate.className).toContain("ring-teal-300");
    expect(candidate.className).toContain("shadow-[0_0_12px_rgba(45,212,191,0.9)]");
    expect(candidate.className).toContain("bg-teal-100");
    expect(candidate.className).not.toContain("ring-emerald-300");
    expect(candidate.className).not.toContain("ring-amber-300");
    expect(candidate.className).not.toContain("ring-amber-400");
  });

  it("shows the teal candidate ring on a face-card spot instead of the amber blocking ring", () => {
    const state = makeState(undefined, "cleared-grid");
    state.grid[1][0] = card(6, "six"); // Jack spot: a number card would otherwise get the amber blocking ring
    const { container } = render(
      <Board
        gameState={state}
        isSelected={noSelection}
        isPairCandidate={(row, col) => row === 1 && col === 0}
        onCellClick={() => {}}
      />,
    );
    const candidate = cells(container)[4];
    expect(candidate.className).toContain("ring-4");
    expect(candidate.className).toContain("ring-teal-300");
    expect(candidate.className).toContain("bg-teal-100");
    expect(candidate.className).not.toContain("ring-amber-400");
  });

  it("keeps the selection ring and background when a cell is both selected and a candidate", () => {
    const state = makeState(undefined, "cleared-grid");
    state.grid[0][1] = card(5, "five");
    const { container } = render(
      <Board
        gameState={state}
        isSelected={(row, col) => row === 0 && col === 1}
        isPairCandidate={(row, col) => row === 0 && col === 1}
        onCellClick={() => {}}
      />,
    );
    const cell = cells(container)[1];
    expect(cell.className).toContain("ring-sky-400");
    expect(cell.className).toContain("bg-zinc-100");
    expect(cell.className).not.toContain("ring-teal-300");
    expect(cell.className).not.toContain("bg-teal-100");
  });

  it("shows the teal candidate ring in the centre, where there is no edge ring", () => {
    const state = makeState(undefined, "cleared-grid");
    state.grid[1][1] = card(9, "nine");
    const { container } = render(
      <Board
        gameState={state}
        isSelected={noSelection}
        isPairCandidate={(row, col) => row === 1 && col === 1}
        onCellClick={() => {}}
      />,
    );
    const candidate = cells(container)[5];
    expect(candidate.className).toContain("ring-4");
    expect(candidate.className).toContain("ring-teal-300");
    expect(candidate.className).toContain("bg-teal-100");
  });
});