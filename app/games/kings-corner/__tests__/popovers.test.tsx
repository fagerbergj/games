import { render, screen, fireEvent } from "@testing-library/react";
import PileCounters from "../components/pile-counters";
import Board from "../components/board";
import CardComponent from "../components/card";
import GamePage from "../page";
import type { Card, GameState } from "../lib/types";

const card = (rank: number, id: string): Card => ({ id, suit: "spades", rank, faceUp: true });

function gameState(overrides: Partial<GameState> = {}): GameState {
  return {
    id: "test-game",
    players: [{ id: "player-1", name: "Player", hand: [], score: 0 }],
    deck: [card(13, "deck-k"), card(12, "deck-q")],
    discardPile: [card(5, "discard-5")],
    currentTurn: 0,
    phase: "playing",
    cheatCount: 0,
    grid: Array(4).fill(null).map(() => Array(4).fill(null)),
    drawnCard: card(7, "drawn-7"),
    ...overrides,
  };
}

describe("PileCounters popovers", () => {
  it("opens the Deck popover and closes it on Escape", () => {
    render(<PileCounters gameState={gameState()} />);
    const deckButton = screen.getByRole("button", { name: /^Deck:/ });
    expect(deckButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(deckButton);
    expect(deckButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Close Deck" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(deckButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close Deck" })).not.toBeInTheDocument();
  });

  it("closes the Discard popover with its close button", () => {
    render(<PileCounters gameState={gameState()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Discard:/ }));
    expect(screen.getByRole("button", { name: "Close Discard Pile" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close Discard Pile" }));
    expect(screen.getByRole("button", { name: /^Discard:/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close Discard Pile" })).not.toBeInTheDocument();
  });

  it("closes a pile popover on outside click (backdrop)", () => {
    const { container } = render(<PileCounters gameState={gameState()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Deck:/ }));

    const backdrop = container.querySelector(".fixed.inset-0");
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(screen.getByRole("button", { name: /^Deck:/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("constrains the pile panel inside the viewport with scroll fallback", () => {
    render(<PileCounters gameState={gameState()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Deck:/ }));

    const panel = screen.getByRole("button", { name: "Close Deck" }).closest(".absolute");
    expect(panel).not.toBeNull();
    expect(panel!.className).toContain("top-full");
    expect(panel!.className).toContain("left-1/2");
    expect(panel!.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(panel!.className).toContain("max-w-[calc(100vw-2rem)]");
    expect(panel!.className).toContain("overflow-y-auto");
  });

  it("keeps pile buttons above the backdrop so the other pile is clickable while open", () => {
    render(<PileCounters gameState={gameState()} />);
    expect(screen.getByRole("button", { name: /^Deck:/ })).toHaveClass("relative", "z-20");
    expect(screen.getByRole("button", { name: /^Discard:/ })).toHaveClass("relative", "z-20");
  });

  it("returns focus to the pile trigger on Escape and on the close button", () => {
    render(<PileCounters gameState={gameState()} />);
    const deckButton = screen.getByRole("button", { name: /^Deck:/ });
    fireEvent.click(deckButton);
    deckButton.focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(deckButton).toHaveFocus();

    const discardButton = screen.getByRole("button", { name: /^Discard:/ });
    fireEvent.click(discardButton);
    fireEvent.click(screen.getByRole("button", { name: "Close Discard Pile" }));
    expect(discardButton).toHaveFocus();
  });

  it("toggles the same pile closed and switches between piles", () => {
    render(<PileCounters gameState={gameState()} />);
    const deckButton = screen.getByRole("button", { name: /^Deck:/ });
    fireEvent.click(deckButton);
    expect(deckButton).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: /^Discard:/ }));
    expect(deckButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Close Discard Pile" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Discard:/ }));
    expect(screen.queryByRole("button", { name: "Close Discard Pile" })).not.toBeInTheDocument();
  });
});

describe("hand-card placement hint", () => {
  function openHint() {
    render(<GamePage />);
    const trigger = screen.getByRole("button", { name: "Placement hint" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    return trigger;
  }

  it("opens above the card with viewport constraints and closes on Escape", () => {
    const { container } = render(<GamePage />);
    const trigger = screen.getByRole("button", { name: "Placement hint" });
    fireEvent.click(trigger);

    const panel = container.querySelector('[class*="bottom-full"]');
    expect(panel).not.toBeNull();
    expect(panel!.className).toContain("left-1/2");
    expect(panel!.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(panel!.className).toContain("max-w-[calc(100vw-2rem)]");
    expect(panel!.className).toContain("overflow-y-auto");
    expect(screen.getByRole("button", { name: "Close placement hint" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close placement hint" })).not.toBeInTheDocument();
  });

  it("closes with its close button", () => {
    const trigger = openHint();
    fireEvent.click(screen.getByRole("button", { name: "Close placement hint" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close placement hint" })).not.toBeInTheDocument();
  });

  it("closes on outside pointer-down", () => {
    const trigger = openHint();
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close placement hint" })).not.toBeInTheDocument();
  });

  it("toggles closed when the trigger is clicked again", () => {
    const trigger = openHint();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close placement hint" })).not.toBeInTheDocument();
  });
});

describe("drag text selection", () => {
  it("marks the board and cards select-none", () => {
    const { container: boardContainer } = render(
      <Board gameState={gameState({ drawnCard: undefined })} isDiscardHighlighted={() => false} onCellClick={vi.fn()} />
    );
    expect(boardContainer.firstChild).toHaveClass("select-none");

    const { container: cardContainer } = render(<CardComponent card={card(7, "drawn-7")} />);
    expect(cardContainer.firstChild).toHaveClass("select-none");
  });
});
