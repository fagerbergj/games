import {
  canSplit, canDoubleDown, canSurrender, splitHand, createHand, calculatePayout,
  calculateHandValue, dealerDraw, dealerDrawRule, isSoftHand, surrenderPayout, evenMoneyPayout,
  calculateInsurancePayout, settleHand,
} from "../engine";
import { DEFAULT_HOUSE_RULES } from "../houseRules";
import type { Card, HouseRules } from "../types";

function card(rank: number, id?: string): Card {
  return { id: id ?? `c-${rank}-${Math.random()}`, suit: "spades" as const, rank, faceUp: true };
}

function rules(overrides: Partial<HouseRules> = {}): HouseRules {
  return { ...DEFAULT_HOUSE_RULES, ...overrides };
}

/* ------------------------------------------------------------------ */
/*  Split mechanics                                                    */
/* ------------------------------------------------------------------ */

describe("canSplit — pair detection and the split cap", () => {
  test.each<[string, number[], boolean]>([
    ["a genuine pair can split", [8, 8], true],
    ["10 + J count as a pair", [10, 11], true],
    ["Q + K count as a pair", [12, 13], true],
    ["non-pair cannot split", [8, 9], false],
    ["a three-card hand cannot split", [8, 8, 2], false],
  ])("%s", (_, ranks, expected) => {
    expect(canSplit(ranks.map((r) => card(r)), rules(), 0)).toBe(expected);
  });

  test("default cap allows a resplit up to 3 splits (4 hands), then stops", () => {
    const r = rules({ maxSplits: 3 });
    expect(canSplit([card(8), card(8)], r, 0)).toBe(true); // 1st split (1 -> 2 hands)
    expect(canSplit([card(8), card(8)], r, 1)).toBe(true); // 2nd split (2 -> 3 hands)
    expect(canSplit([card(8), card(8)], r, 2)).toBe(true); // 3rd split (3 -> 4 hands)
    expect(canSplit([card(8), card(8)], r, 3)).toBe(false); // cap reached
  });

  test("maxSplits: 0 disables splitting entirely", () => {
    expect(canSplit([card(8), card(8)], rules({ maxSplits: 0 }), 0)).toBe(false);
  });

  test("maxSplits: 1 allows exactly one split", () => {
    const r = rules({ maxSplits: 1 });
    expect(canSplit([card(8), card(8)], r, 0)).toBe(true);
    expect(canSplit([card(8), card(8)], r, 1)).toBe(false);
  });
});

describe("splitHand — deals the second card only to the hand about to be played", () => {
  test("hand A gets the fresh draw, hand B waits with just its original card", () => {
    const original = createHand([card(8, "a"), card(8, "b")], 100);
    const deck = [card(3, "d1"), card(9, "d2"), card(2, "d3")];

    const { hands: [handA, handB], deck: remaining } = splitHand(original, deck);

    expect(handA.cards.map(c => c.id)).toEqual(["a", "d1"]);
    expect(handB.cards.map(c => c.id)).toEqual(["b"]);
    expect(handA.bet).toBe(100);
    expect(handB.bet).toBe(100);
    expect(handA.isSplitHand).toBe(true);
    expect(handB.isSplitHand).toBe(true);
    expect(handA.isSplitAces).toBe(false);
    expect(remaining).toEqual([card(9, "d2"), card(2, "d3")]);
  });

  test("splitting a pair of aces flags both hands isSplitAces and still deals only hand A's card", () => {
    // The one-card rule (dealing hand B's card immediately, then freezing both at
    // "stood") is enforced by the caller, not by splitHand.
    const original = createHand([card(1, "a"), card(1, "b")], 50);
    const { hands: [handA, handB] } = splitHand(original, [card(10, "d1"), card(9, "d2")]);
    expect(handA.cards).toHaveLength(2);
    expect(handB.cards).toHaveLength(1);
    expect(handA.isSplitAces).toBe(true);
    expect(handB.isSplitAces).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/*  Split 21 is not a natural blackjack                                */
/* ------------------------------------------------------------------ */

describe("a 21 from a split hand pays 1:1, never the blackjack bonus", () => {
  test("split hand reaching 21 (e.g. A + K after splitting aces) pays even money", () => {
    const dealer = [card(10), card(8)]; // dealer 18, doesn't matter for the win amount
    const splitHandCards = [card(1), card(13)]; // A + K = 21, but from a split pair
    const result = calculatePayout(splitHandCards, dealer, 100, rules(), { isSplitHand: true });
    expect(result.result).toBe("win");
    expect(result.amount).toBe(100); // 1:1, not 150
  });

  test("the same two cards on a non-split hand DO pay the blackjack bonus", () => {
    const dealer = [card(10), card(8)];
    const result = calculatePayout([card(1), card(13)], dealer, 100, rules(), { isSplitHand: false });
    expect(result.result).toBe("blackjack");
    expect(result.amount).toBe(150);
  });

  test("a split hand's 21 still pushes against a dealer total of 21", () => {
    const dealer = [card(10), card(5), card(6)]; // 21
    const result = calculatePayout([card(1), card(13)], dealer, 100, rules(), { isSplitHand: true });
    expect(result.result).toBe("push");
  });
});

/* ------------------------------------------------------------------ */
/*  Split aces: one card only (toggleable)                             */
/* ------------------------------------------------------------------ */

describe("split aces one-card rule", () => {
  test("with the toggle off, a split-aces hand can still be evaluated as a normal hittable hand", () => {
    // canDoubleDown / normal play only cares about the hand's cards and isSplitHand,
    // not isSplitAces -- the "one card only" restriction is a UI/orchestration
    // decision (locking the hand at "stood" immediately after the split).
    const r = rules({ splitAcesOneCardOnly: false });
    const hand = [card(1), card(9)]; // A + 9 after a split-ace draw
    expect(canDoubleDown(hand, r, true)).toBe(true); // DAS still governs, not the ace toggle
  });
});

/* ------------------------------------------------------------------ */
/*  Double after split (DAS)                                           */
/* ------------------------------------------------------------------ */

describe("double after split (DAS)", () => {
  test.each<[string, boolean, boolean, boolean]>([
    ["DAS on: a split hand can double on its first two cards", true, true, true],
    ["DAS off: a split hand cannot double", false, true, false],
    ["DAS off does not affect a non-split hand's ability to double", false, false, true],
  ])("%s", (_, doubleAfterSplit, isSplitHand, expected) => {
    expect(canDoubleDown([card(5), card(6)], rules({ doubleAfterSplit }), isSplitHand)).toBe(expected);
  });
});

describe("double restriction: any two cards vs 9/10/11 only", () => {
  test("any2 allows doubling on a low total", () => {
    expect(canDoubleDown([card(2), card(3)], rules({ doubleRestriction: "any2" }), false)).toBe(true);
  });

  test("9-11 restriction allows exactly 9, 10, and 11 and blocks totals outside that range", () => {
    const r = rules({ doubleRestriction: "9-11" });
    expect(canDoubleDown([card(2), card(3)], r, false)).toBe(false); // 5, below range
    expect(canDoubleDown([card(4), card(5)], r, false)).toBe(true); // 9
    expect(canDoubleDown([card(5), card(5)], r, false)).toBe(true); // 10
    expect(canDoubleDown([card(6), card(5)], r, false)).toBe(true); // 11
    expect(canDoubleDown([card(6), card(6)], r, false)).toBe(false); // 12, above range
  });
});

/* ------------------------------------------------------------------ */
/*  H17 vs S17 — soft 17                                                */
/* ------------------------------------------------------------------ */

describe("isSoftHand", () => {
  test("A + 6 is soft (Ace counted as 11)", () => {
    expect(isSoftHand([card(1), card(6)])).toBe(true);
  });
  test("10 + 7 is hard", () => {
    expect(isSoftHand([card(10), card(7)])).toBe(false);
  });
});

describe("dealer hits or stands on soft 17 per house rule", () => {
  test("S17: dealer stands on a soft 17 (A+6)", () => {
    const hand = [card(1), card(6)];
    const deck = [card(5)]; // would draw this if it hit
    const result = dealerDraw(deck, hand, rules({ dealerHitsSoft17: false }));
    expect(result.hand).toHaveLength(2);
  });

  test("H17: dealer hits a soft 17 (A+6) and keeps drawing per the normal rule", () => {
    const hand = [card(1), card(6)];
    const deck = [card(5), card(9)];
    // H17 draws on the soft 17: A+6+5 = 22 (soft breaks to 12), still < 17,
    // so it draws again: 12 + 9 = 21, stands.
    const result = dealerDraw(deck, hand, rules({ dealerHitsSoft17: true }));
    expect(result.hand.map((c) => c.rank)).toEqual([1, 6, 5, 9]);
    expect(calculateHandValue(result.hand)).toBe(21);
    expect(result.deck).toHaveLength(0);
  });

  test.each<[string, number, boolean, boolean, boolean]>([
    ["H17 hits an explicit soft 17", 17, true, true, true],
    ["S17 stands on an explicit soft 17", 17, true, false, false],
    ["HARD 17 stands under H17", 17, false, true, false],
    ["HARD 17 stands under S17", 17, false, false, false],
    ["under 17 always hits", 16, false, true, true],
    ["over 17 always stands", 18, true, true, false],
  ])("dealerDrawRule: %s", (_, total, isSoft, dealerHitsSoft17, expected) => {
    expect(dealerDrawRule(total, isSoft, rules({ dealerHitsSoft17 }))).toBe(expected);
  });
});

/* ------------------------------------------------------------------ */
/*  3:2 vs 6:5 blackjack payout                                        */
/* ------------------------------------------------------------------ */

describe("blackjack payout: 3:2 vs 6:5", () => {
  test.each<[string, "3:2" | "6:5", number, number]>([
    ["3:2 pays 150 on a 100 bet", "3:2", 100, 150],
    ["6:5 pays 120 on a 100 bet — worse for the player", "6:5", 100, 120],
  ])("%s", (_, blackjackPayout, bet, amount) => {
    const result = calculatePayout([card(1), card(13)], [card(9), card(8)], bet, rules({ blackjackPayout }));
    expect(result).toEqual({ result: "blackjack", amount });
  });
});

/* ------------------------------------------------------------------ */
/*  Surrender                                                          */
/* ------------------------------------------------------------------ */

describe("late surrender", () => {
  test("returns exactly half the bet as a net loss", () => {
    expect(surrenderPayout(100)).toEqual({ result: "surrender", amount: -50 });
    expect(surrenderPayout(75)).toEqual({ result: "surrender", amount: -37.5 });
  });

  test("canSurrender: only available when rules.surrender is 'late'", () => {
    expect(canSurrender(rules({ surrender: "late" }), [card(10), card(6)], false)).toBe(true);
    expect(canSurrender(rules({ surrender: "none" }), [card(10), card(6)], false)).toBe(false);
  });

  test("canSurrender: never offered on a split hand", () => {
    expect(canSurrender(rules({ surrender: "late" }), [card(10), card(6)], true)).toBe(false);
  });

  test("canSurrender: never offered after a hit (hand no longer has 2 cards)", () => {
    expect(canSurrender(rules({ surrender: "late" }), [card(10), card(6), card(2)], false)).toBe(false);
  });

  test("settleHand honors an already-resolved surrender result rather than re-scoring the hand", () => {
    const hand = createHand([card(10), card(6)], 100, { status: "surrendered", result: surrenderPayout(100) });
    const result = settleHand(hand, [card(10), card(9)], rules());
    expect(result).toEqual({ result: "surrender", amount: -50 });
  });
});

/* ------------------------------------------------------------------ */
/*  Insurance                                                           */
/* ------------------------------------------------------------------ */

describe("insurance", () => {
  test("wins 2:1 when the dealer has a natural", () => {
    const net = calculateInsurancePayout(25, [card(1), card(13)]);
    expect(net).toBe(50);
  });

  test("loses the side bet when the dealer does not have a natural", () => {
    const net = calculateInsurancePayout(25, [card(9), card(8)]);
    expect(net).toBe(-25);
  });

  test("a declined ($0) insurance bet nets zero either way", () => {
    // -insuranceBet on a zero bet is -0 in JS -- +0 for the comparison, same value.
    expect(calculateInsurancePayout(0, [card(1), card(13)]) + 0).toBe(0);
    expect(calculateInsurancePayout(0, [card(9), card(8)]) + 0).toBe(0);
  });

  test("even-money locks in a guaranteed 1:1 payout on the player's own blackjack", () => {
    expect(evenMoneyPayout(100)).toEqual({ result: "even-money", amount: 100 });
  });
});
