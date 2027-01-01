import { render, screen } from "@testing-library/react";
import { ClearedGridBanner } from "../page";
import type { Card, GameState } from "../lib/types";

const card = (rank: number, id: string): Card => ({ id, suit: "spades", rank, faceUp: true });

function makeState(grid: (Card | null)[][]): GameState {
  return {
    id: "banner-test",
    players: [{ id: "player-1", name: "Player", hand: [], score: 0 }],
    deck: [card(13, "deck-k"), card(12, "deck-q")],
    discardPile: [],
    currentTurn: 0,
    phase: "cleared-grid",
    cheatCount: 0,
    grid,
  };
}

function fullGrid(): (Card | null)[][] {
  // 16 cards, including a 4/6 pair so the default "click a card" line applies.
  const ranks = [13, 12, 11, 13, 11, 4, 6, 11, 11, 9, 1, 11, 13, 12, 10, 13];
  return ranks.map((rank, index) => card(rank, `grid-${index}`)).reduce<(Card | null)[][]>(
    (rows, cell, index) => {
      if (index % 4 === 0) rows.push([]);
      rows[rows.length - 1].push(cell);
      return rows;
    },
    [],
  );
}

describe("ClearedGridBanner wording", () => {
  it("says Grid full when all 16 cells are filled", () => {
    render(<ClearedGridBanner gameState={makeState(fullGrid())} selected={null} hasPartner={false} />);

    expect(screen.getByText(/Grid full — 16 cards remaining/)).toBeInTheDocument();
    expect(screen.getByText(/Deck: 2/)).toBeInTheDocument();
    expect(screen.getByText(/Click a card to discard/)).toBeInTheDocument();
  });

  it("says Discard phase, not Grid full, once cards have been cleared", () => {
    const grid = fullGrid();
    grid[1][1] = null; // the 4
    grid[1][2] = null; // the 6
    render(<ClearedGridBanner gameState={makeState(grid)} selected={null} hasPartner={false} />);

    expect(screen.getByText(/Discard phase — 14 cards remaining/)).toBeInTheDocument();
    expect(screen.queryByText(/Grid full/)).not.toBeInTheDocument();
  });

  it("keeps the selected-card sub-line when a partner is available", () => {
    const grid = fullGrid();
    render(
      <ClearedGridBanner gameState={makeState(grid)} selected={{ row: 1, col: 1 }} hasPartner={true} />,
    );

    expect(screen.getByText(/4 selected — click a 6 to discard both/)).toBeInTheDocument();
  });

  it("reports no partner for the selected card when hasPartner is false", () => {
    const grid = fullGrid();
    grid[1][2] = null; // remove the 6
    render(
      <ClearedGridBanner gameState={makeState(grid)} selected={{ row: 1, col: 1 }} hasPartner={false} />,
    );

    expect(screen.getByText(/4 selected — no 6 on the board/)).toBeInTheDocument();
  });
});