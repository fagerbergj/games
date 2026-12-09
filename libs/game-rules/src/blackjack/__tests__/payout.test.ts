import { calculatePayout, updateBankroll } from "../engine";
import { DEFAULT_HOUSE_RULES } from "../houseRules";
import type { Card } from "../types";

function makeHand(ranks: number[]): Card[] {
  return ranks.map((r, i) => ({ id: `c-${i}`, suit: "spades" as const, rank: r, faceUp: true }));
}

describe("calculatePayout — player natural blackjack", () => {
  test.each([
    ["$100 at 3:2 → +150", 100, DEFAULT_HOUSE_RULES, 150],
    ["$25 at 3:2 → +37.5 (exact half-dollar, no rounding)", 25, DEFAULT_HOUSE_RULES, 37.5],
    ["$25 at 6:5 → +30", 25, { ...DEFAULT_HOUSE_RULES, blackjackPayout: "6:5" as const }, 30],
  ])("player BJ vs non-BJ: %s", (_, bet, rules, amount) => {
    const player = makeHand([1, 10]);
    const dealer = makeHand([8, 6]);
    expect(calculatePayout(player, dealer, bet, rules)).toEqual({ result: "blackjack", amount });
  });

  test("player BJ vs also BJ → push (amount 0)", () => {
    const pj = [{ id: "x-1", suit: "diamonds" as const, rank: 1, faceUp: true }, { id: "x-2", suit: "hearts" as const, rank: 13, faceUp: true }];
    const dj = [{ id: "y-1", suit: "spades" as const,     rank: 1, faceUp: true }, { id: "y-2", suit: "clubs" as const,   rank: 12, faceUp: true }];
    expect(calculatePayout(pj, dj, 100)).toEqual({ result: "push", amount: 0 });
  });
});

describe("calculatePayout — normal game results", () => {
  test.each([
    ["normal win (player higher, no BJ)", [10, 9], [8, 6], 100, { result: "win", amount: 100 }],
    ["normal loss (dealer has higher value)", [10, 6], [10, 7], 100, { result: "loss", amount: -100 }],
    ["push (same total, no BJ)", [5, 7], [3, 9], 50, { result: "push", amount: 0 }],
    ["dealer BJ while player has no BJ → loss", [10, 6], [1, 10], 100, { result: "loss", amount: -100 }],
    ["player bust beats any dealer hand → still loss", [10, 6, 9], [3, 7], 75, { result: "loss", amount: -75 }],
    ["both bust → player still loses (player busts first, standard rule)", [10, 6, 9], [9, 6, 7], 75, { result: "loss", amount: -75 }],
  ])("%s", (_, playerRanks, dealerRanks, bet, expected) => {
    expect(calculatePayout(makeHand(playerRanks), makeHand(dealerRanks), bet)).toEqual(expected);
  });
});

describe("calculatePayout — dealer bust", () => {
  // Includes live-bug regression (A+3+K+K = 24): dealer bust must win for the player, not resolve as a loss.
  test.each([
    ["dealer 22 vs player 18 → win", [10, 8], [9, 6, 7], 100, 100],
    ["dealer 24 (A+3+K+K) vs player 19 → win", [10, 9], [1, 3, 13, 13], 5, 5],
  ])("%s", (_, playerRanks, dealerRanks, bet, amount) => {
    expect(calculatePayout(makeHand(playerRanks), makeHand(dealerRanks), bet)).toEqual({ result: "win", amount });
  });
});

describe("updateBankroll", () => {
  // Rule: a loss can never push the bankroll below zero, it floors at 0 rather than going negative.
  // In practice this never truncates a real stake, because placeBet (hooks/useBlackjack.ts) already
  // clamps every bet to at most the current bankroll before a hand is dealt.
  test.each([
    ["win — bankroll increases by bet", 600, 100, 700],
    ["loss — bankroll decreases by bet", 500, -100, 400],
    ["push — no change", 500, 0, 500],
    ["blackjack win (+bet*1.5)", 500, 250, 750],
    ["overshoot — loss larger than bankroll floors at zero", 30, -60, 0],
  ])("%s", (_, bankroll, delta, expected) => {
    expect(updateBankroll(bankroll, delta)).toBe(expected);
  });
});
