import { hiLoValue, runningCount, decksRemaining, trueCount, countMeaning, rankLabel } from "../count";
import type { Card } from "../types";

function card(rank: number): Card {
  return { id: `c-${rank}-${Math.random()}`, suit: "spades" as const, rank, faceUp: true };
}

describe("hiLoValue", () => {
  test.each<[string, number[], number]>([
    ["2-6 are +1", [2, 3, 4, 5, 6], 1],
    ["7-9 are 0", [7, 8, 9], 0],
    ["10/J/Q/K and Ace are -1", [10, 11, 12, 13, 1], -1],
  ])("%s", (_, ranks, expected) => {
    for (const r of ranks) expect(hiLoValue(r)).toBe(expected);
  });
});

describe("rankLabel", () => {
  test("face cards and ace get letters", () => {
    expect(rankLabel(1)).toBe("A");
    expect(rankLabel(11)).toBe("J");
    expect(rankLabel(12)).toBe("Q");
    expect(rankLabel(13)).toBe("K");
  });
  test("number cards are their own label", () => {
    expect(rankLabel(7)).toBe("7");
  });
});

describe("runningCount — known sequence", () => {
  test.each<[string, number[], number]>([
    ["a mixed sequence sums Hi-Lo tags in order", [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1], 0],
    ["all low cards push the count positive", [2, 3, 4, 5, 6], 5],
    ["all tens/aces push the count negative", [10, 11, 12, 13, 1], -5],
    ["empty sequence is 0", [], 0],
  ])("%s", (_, ranks, expected) => {
    expect(runningCount(ranks.map(card))).toBe(expected);
  });

  test("accumulates incrementally the same as computing it all at once", () => {
    const first = [2, 2, 2].map(card);
    const second = [10, 10].map(card);
    expect(runningCount(first) + runningCount(second)).toBe(runningCount([...first, ...second]));
  });
});

describe("decksRemaining", () => {
  test.each<[string, number, number]>([
    ["full 6-deck shoe", 6 * 52, 6],
    ["half a deck left", 26, 0.5],
    ["floors at 0.5 decks when nearly empty", 5, 0.5],
    ["floors at 0.5 decks when empty", 0, 0.5],
  ])("%s", (_, remaining, expected) => {
    expect(decksRemaining(remaining)).toBe(expected);
  });
});

describe("trueCount", () => {
  test.each<[string, number, number, number]>([
    ["running +6 over 3.0 decks remaining ≈ +2.0", 6, 3, 2],
    ["rounds to the nearest half (5 / 3 = 1.666… → 1.5)", 5, 3, 1.5],
    ["rounds a value nearer the next half up (7 / 4 = 1.75 → 2.0)", 7, 4, 2],
    ["negative running count produces a negative true count", -8, 4, -2],
    ["zero running count is neutral regardless of decks remaining", 0, 2, 0],
    ["clamps the divisor at 0.5 decks near shoe exhaustion", 1, 0.1, 2],
  ])("%s", (_, running, decks, expected) => {
    expect(trueCount(running, decks)).toBe(expected);
  });
});

describe("countMeaning", () => {
  test("neutral around zero", () => {
    expect(countMeaning(0)).toMatch(/neutral/i);
    expect(countMeaning(1)).toMatch(/neutral/i);
    expect(countMeaning(-0.5)).toMatch(/neutral/i);
  });
  test("favorable at +2 or better", () => {
    expect(countMeaning(2)).toMatch(/rich in tens/i);
    expect(countMeaning(3.5)).toMatch(/rich in tens/i);
  });
  test("unfavorable at -1 or worse", () => {
    expect(countMeaning(-1)).toMatch(/small-card heavy/i);
    expect(countMeaning(-4)).toMatch(/small-card heavy/i);
  });
  test("meaning text differs across bands (not a constant string)", () => {
    const texts = new Set([countMeaning(-3), countMeaning(0), countMeaning(3)]);
    expect(texts.size).toBe(3);
  });
});
