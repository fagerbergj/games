import { calculateHandValue, isBlackjack } from "../engine";
import type { Card } from "../types";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function card(rank: number): Card {
  return { id: `h-${rank}`, suit: "spades" as const, rank, faceUp: true };
}

describe("calculateHandValue", () => {
  test.each<[string, number[], number]>([
    ["empty hand", [], 0],
    ["basic sum of number cards", [2, 3], 5],
    ["face cards (J/Q/K) each count as 10", [11, 12, 13], 30],
    ["hard sum exactly 21", [10, 6, 5], 21],
    ["large hand bust — multiple cards >21", [10, 7, 7], 24],
    ["single Ace = 11", [1], 11],
    ["soft ace — A + 6 = 17 (Ace = 11)", [1, 6], 17],
    ["soft total with a face card — A + Q = 21", [1, 12], 21],
    ["hard ace — A + 6 + 7 falls back to Ace = 1 → 14", [1, 6, 7], 14],
    ["two Aces = 12 (one soft, one hard)", [1, 1], 12],
    // Only one Ace can count as 11; 11 + 1 + 10 = 22 busts, so both Aces fall back to 1.
    ["multiple aces and a face card — A + A + K = 12", [1, 1, 13], 12],
    ["multiple aces totaling 21 — A + A + 9 = 21", [1, 1, 9], 21],
  ])("%s", (_, ranks, expected) => {
    expect(calculateHandValue(ranks.map(card))).toBe(expected);
  });
});

describe("isBlackjack", () => {
  test.each<[string, number[], boolean]>([
    ["Ace + King (2 cards, 21) → true", [1, 13], true],
    ["three-card 21 is NOT blackjack (must be exactly 2 cards) — A + A + 9", [1, 1, 9], false],
    ["two cards totaling less than 21 → false", [10, 6], false],
  ])("%s", (_, ranks, expected) => {
    expect(isBlackjack(ranks.map(card))).toBe(expected);
  });
});
