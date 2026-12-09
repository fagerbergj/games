import { dealerDraw, dealerDrawRule, calculateHandValue } from "../engine";
import type { Card } from "../types";

/* ------------------------------------------------------------------ */
/*  Test helpers                                                      */
/* ------------------------------------------------------------------ */

function card(rank: number): Card {
  return { id: `r-${rank}`, suit: "spades" as const, rank, faceUp: true };
}

/* ------------------------------------------------------------------ */
/*  Dealer draw rule (stand at 17+)                                   */
/* ------------------------------------------------------------------ */

describe("dealerDrawRule", () => {
  test("any value ≥ 17 → stand", () => { for (let v = 17; v <= 26; v++) expect(dealerDrawRule(v)).toBe(false); });
  test("any value ≤ 16 → draw",  () => { for (let v = 0; v <= 16; v++) expect(dealerDrawRule(v)).toBe(true); });
});

/* ------------------------------------------------------------------ */
/*  dealerDraw (full function)                                        */
/* ------------------------------------------------------------------ */

describe("dealerDraw", () => {
  test("stands on hard 17 — hand and deck unchanged", () => {
    const hand = [card(10), card(7)]; // 17
    const deck: Card[] = [card(2)];   // one unseen card

    const result = dealerDraw(deck, [...hand]);
    expect(result.hand).toHaveLength(2);
    expect(calculateHandValue(result.hand)).toBe(17);
    expect(result.deck).toEqual(deck);
  });

  test.each<[string, number[], number[], number]>([
    ["hits to 17 boundary and stands", [4, 5], [8, 7, 6], 17],
    ["hits to 21 and stands", [5, 6], [10, 3], 21],
    ["draws into a bust (>21)", [8, 6], [9], 23],
  ])("%s", (_, handRanks, deckRanks, expectedValue) => {
    const result = dealerDraw(deckRanks.map(card), handRanks.map(card));
    expect(result.hand).toHaveLength(handRanks.length + 1);
    expect(calculateHandValue(result.hand)).toBe(expectedValue);
  });

  test("returns new arrays, does not mutate input", () => {
    const hand = [card(10), card(6)];  // 16 → draws once and stands on 21
    const deck = [card(5), card(8)];
    const origLenHand = hand.length;
    const origLenDeck = deck.length;

    const result = dealerDraw(deck, hand);

    expect(result.hand).not.toBe(hand);
    expect(result.deck).not.toBe(deck);
    expect(hand).toHaveLength(origLenHand);
    expect(deck).toHaveLength(origLenDeck);
    expect(result.hand).toHaveLength(3);
    expect(result.deck).toHaveLength(1);
  });

  test("each draw consumes the deck — no repeated top card across multiple draws", () => {
    // Hand [2, 3] = 5 needs several draws before standing. Deck has 4 distinct cards
    // so the top card can never legitimately repeat.
    const hand = [{ id: "p-2", suit: "spades" as const, rank: 2, faceUp: true },
                  { id: "p-3", suit: "spades" as const, rank: 3, faceUp: true }];
    const deck = [
      { id: "d-1", suit: "hearts" as const, rank: 4, faceUp: true },
      { id: "d-2", suit: "hearts" as const, rank: 4, faceUp: true },
      { id: "d-3", suit: "hearts" as const, rank: 4, faceUp: true },
      { id: "d-4", suit: "hearts" as const, rank: 10, faceUp: true },
    ];
    const originalLength = deck.length;

    const result = dealerDraw(deck, [...hand]);
    const drawnFromDeck = result.hand.slice(hand.length);

    // 5 → draw 4 (9) → draw 4 (13) → draw 4 (17, stands): three draws, all distinct ids.
    expect(drawnFromDeck.map(c => c.id)).toEqual(["d-1", "d-2", "d-3"]);
    const ids = drawnFromDeck.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(result.deck.length + drawnFromDeck.length).toBe(originalLength);
    expect(calculateHandValue(result.hand)).toBe(17);
  });
});
