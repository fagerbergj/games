import { render, screen, fireEvent } from "@testing-library/react";
import PileCounters from "../components/pile-counters";
import Board from "../components/board";
import CardComponent from "../components/card";
import CardPlacementHint from "../components/placement-hint";
import RulesPopover from "../components/rules-popover";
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

describe("header Rules popover", () => {
  function openRules() {
    render(<RulesPopover />);
    const trigger = screen.getByRole("button", { name: "Rules" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    return trigger;
  }

  it("opens with the full legend and viewport constraints", () => {
    const trigger = openRules();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Close rules" })).toBeInTheDocument();
    expect(screen.getByText(/Green — valid placement for the drawn card/)).toBeInTheDocument();
    expect(screen.getByText(/Blue — restricted for this face card/)).toBeInTheDocument();
    expect(screen.getByText("Winning face card")).toBeInTheDocument();
    expect(screen.getByText(/Blocking edge slot/)).toBeInTheDocument();
    expect(screen.getByText("Wrong face card")).toBeInTheDocument();
    expect(screen.getByText("Selected card")).toBeInTheDocument();
    expect(screen.getByText("Valid pair partner")).toBeInTheDocument();
    expect(screen.getByText("Win / loss")).toBeInTheDocument();
    expect(screen.getByText(/Win by filling every edge spot with its matching face card/)).toBeInTheDocument();
    expect(screen.getByText(/No Moves Available/)).toBeInTheDocument();
    expect(screen.getByText(/Cheat reshuffles the deck and/)).toBeInTheDocument();

    const closeButton = screen.getByRole("button", { name: "Close rules" });
    expect(closeButton.className).toContain("min-w-9");
    expect(closeButton.className).toContain("min-h-9");
    const spotGrid = screen.getByText(/Corners \(4 spots\)/).closest("div")!.parentElement!;
    expect(spotGrid.className).toContain("grid-cols-1");
    expect(spotGrid.className).toContain("sm:grid-cols-2");

    const panel = screen.getByRole("dialog", { name: "Grid rules" });
    expect(panel.className).toContain("top-full");
    expect(panel.className).toContain("right-0");
    expect(panel.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(panel.className).toContain("w-[min(430px,calc(100vw-2rem))]");
    expect(panel.className).toContain("overflow-y-auto");
  });

  it("closes on Escape", () => {
    const trigger = openRules();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close rules" })).not.toBeInTheDocument();
  });

  it("closes with its close button", () => {
    const trigger = openRules();
    fireEvent.click(screen.getByRole("button", { name: "Close rules" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close rules" })).not.toBeInTheDocument();
  });

  it("closes on outside pointer-down", () => {
    const trigger = openRules();
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close rules" })).not.toBeInTheDocument();
  });

  it("toggles closed when the trigger is clicked again", () => {
    const trigger = openRules();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Close rules" })).not.toBeInTheDocument();
  });
});

describe("placement hint labels", () => {
  it("labels both columns and uses None/0 instead of dashes", () => {
    const state = gameState({ drawnCard: card(4, "drawn-4"), discardPile: [card(6, "discard-6")] });
    state.grid[1][1] = card(4, "board-4");
    render(<CardPlacementHint card={card(4, "drawn-4")} gameState={state} onClose={vi.fn()} />);

    expect(screen.getByText("This card (4)")).toBeInTheDocument();
    expect(screen.getByText("Pair (6)")).toBeInTheDocument();
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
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
      <Board gameState={gameState({ drawnCard: undefined })} isSelected={() => false} isPairCandidate={() => false} onCellClick={vi.fn()} />
    );
    expect(boardContainer.firstChild).toHaveClass("select-none");

    const { container: cardContainer } = render(<CardComponent card={card(7, "drawn-7")} />);
    expect(cardContainer.firstChild).toHaveClass("select-none");
  });

  it("marks the GamePage wrapper select-none so the header cannot select text", () => {
    const { container } = render(<GamePage />);
    expect(container.firstChild).toHaveClass("select-none");
  });
});