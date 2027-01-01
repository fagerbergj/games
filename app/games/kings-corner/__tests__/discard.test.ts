import { useState } from "react";
import { renderHook, act } from "@testing-library/react";
import { useDiscardSelection } from "../hooks/useDiscardSelection";
import type { GameState, Card } from "../lib/types";

const card = (rank: number, id: string): Card => ({ id, suit: "spades", rank, faceUp: true });

function emptyGrid(): GameState["grid"] {
  return Array(4).fill(null).map(() => Array(4).fill(null));
}

function stateWith(grid: GameState["grid"], phase: GameState["phase"] = "cleared-grid"): GameState {
  return {
    id: "1",
    players: [{ id: "p1", name: "P1", hand: [], score: 0 }],
    deck: [],
    discardPile: [],
    currentTurn: 0,
    phase,
    cheatCount: 0,
    grid,
  };
}

function harness(initial: GameState) {
  return renderHook(() => {
    const [gameState, setGameState] = useState<GameState | null>(initial);
    return { ...useDiscardSelection(gameState, setGameState), gameState, setGameState };
  });
}

describe("useDiscardSelection", () => {
  it("discards a 5+5 pair and adds 2 to the discard pile", () => {
    const grid = emptyGrid();
    grid[0][0] = card(5, "five-a");
    grid[0][1] = card(5, "five-b");
    const { result } = harness(stateWith(grid));

    act(() => { result.current.click(0, 0); });
    expect(result.current.selected).toEqual({ row: 0, col: 0 });
    expect(result.current.isSelected(0, 0)).toBe(true);
    expect(result.current.isPairCandidate(0, 1)).toBe(true);
    expect(result.current.isPairCandidate(0, 0)).toBe(false);
    expect(result.current.hasPartner).toBe(true);

    act(() => { result.current.click(0, 1); });
    expect(result.current.gameState!.grid[0][0]).toBeNull();
    expect(result.current.gameState!.grid[0][1]).toBeNull();
    expect(result.current.gameState!.discardPile).toHaveLength(2);
    expect(result.current.selected).toBeNull();
  });

  it("discards a 3+7 pair", () => {
    const grid = emptyGrid();
    grid[1][1] = card(3, "three");
    grid[2][2] = card(7, "seven");
    const { result } = harness(stateWith(grid));

    act(() => { result.current.click(1, 1); });
    act(() => { result.current.click(2, 2); });

    expect(result.current.gameState!.grid[1][1]).toBeNull();
    expect(result.current.gameState!.grid[2][2]).toBeNull();
    expect(result.current.gameState!.discardPile).toHaveLength(2);
  });

  it("discards a single 10 immediately", () => {
    const grid = emptyGrid();
    grid[1][1] = card(10, "ten");
    const { result } = harness(stateWith(grid));

    act(() => { result.current.click(1, 1); });

    expect(result.current.gameState!.grid[1][1]).toBeNull();
    expect(result.current.gameState!.discardPile).toHaveLength(1);
    expect(result.current.selected).toBeNull();
  });

  it("deselects when the selected card is clicked again", () => {
    const grid = emptyGrid();
    grid[0][0] = card(5, "five");
    const { result } = harness(stateWith(grid));

    act(() => { result.current.click(0, 0); });
    expect(result.current.isSelected(0, 0)).toBe(true);

    act(() => { result.current.click(0, 0); });
    expect(result.current.selected).toBeNull();
    expect(result.current.isSelected(0, 0)).toBe(false);
    expect(result.current.gameState!.grid[0][0]).not.toBeNull();
    expect(result.current.gameState!.discardPile).toHaveLength(0);
  });

  it("reselects when a non-pair card is clicked, marking its partner as a candidate", () => {
    const grid = emptyGrid();
    grid[0][0] = card(5, "five");
    grid[0][1] = card(3, "three");
    grid[0][2] = card(7, "seven");
    const { result } = harness(stateWith(grid));

    act(() => { result.current.click(0, 0); });
    // A lone 5 has no partner, but the selection itself must still be visible.
    expect(result.current.isSelected(0, 0)).toBe(true);
    expect(result.current.isPairCandidate(0, 1)).toBe(false);
    expect(result.current.hasPartner).toBe(false);

    act(() => { result.current.click(0, 1); });
    expect(result.current.selected).toEqual({ row: 0, col: 1 });
    expect(result.current.isPairCandidate(0, 2)).toBe(true);
    expect(result.current.hasPartner).toBe(true);
    expect(result.current.gameState!.discardPile).toHaveLength(0);
  });

  it("reports no partner for a 3+7 board until the 3 is selected", () => {
    const grid = emptyGrid();
    grid[1][1] = card(3, "three");
    grid[2][2] = card(7, "seven");
    const { result } = harness(stateWith(grid));
    expect(result.current.hasPartner).toBe(false);

    act(() => { result.current.click(1, 1); });
    expect(result.current.hasPartner).toBe(true);
  });

  it("ignores face cards, empty cells, and clicks outside the cleared-grid phase", () => {
    const grid = emptyGrid();
    grid[0][0] = card(13, "king");
    const { result } = harness(stateWith(grid));
    act(() => { result.current.click(0, 0); });
    expect(result.current.selected).toBeNull();
    act(() => { result.current.click(1, 1); });
    expect(result.current.selected).toBeNull();

    const playing = emptyGrid();
    playing[0][0] = card(5, "five");
    const playingHook = harness(stateWith(playing, "playing"));
    act(() => { playingHook.result.current.click(0, 0); });
    expect(playingHook.result.current.selected).toBeNull();
    expect(playingHook.result.current.gameState!.grid[0][0]).not.toBeNull();
  });
});