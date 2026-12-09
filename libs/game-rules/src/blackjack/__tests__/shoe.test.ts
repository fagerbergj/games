import { createShoe, needsReshuffle, DECK_COUNT_OPTIONS, PENETRATION_THRESHOLD } from "../shoe";

describe("createShoe — composition", () => {
  test.each(DECK_COUNT_OPTIONS)("%i decks produces %i×52 cards", (n) => {
    expect(createShoe(n)).toHaveLength(n * 52);
  });

  test("exactly N copies of each rank+suit combination", () => {
    const n = 4;
    const shoe = createShoe(n);
    const counts = new Map<string, number>();
    for (const card of shoe) {
      const key = `${card.suit}-${card.rank}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // 4 suits x 13 ranks = 52 distinct rank+suit combinations.
    expect(counts.size).toBe(52);
    for (const count of counts.values()) {
      expect(count).toBe(n);
    }
  });

  test("card ids are unique within a shoe instance", () => {
    const shoe = createShoe(6);
    const ids = new Set(shoe.map((c) => c.id));
    expect(ids.size).toBe(shoe.length);
  });

  test("single-deck shoe still has 52 unique cards", () => {
    const shoe = createShoe(1);
    expect(shoe).toHaveLength(52);
    const counts = new Map<string, number>();
    for (const card of shoe) {
      const key = `${card.suit}-${card.rank}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(52);
    for (const count of counts.values()) expect(count).toBe(1);
  });

  test("shuffled — not returned in build order", () => {
    // Build order is hearts A-K, diamonds A-K, ... — statistically near-certain
    // to differ from a real shuffle across 312 cards.
    const shoe = createShoe(6);
    const first13Ranks = shoe.slice(0, 13).map((c) => c.rank);
    const buildOrderRanks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
    expect(first13Ranks).not.toEqual(buildOrderRanks);
  });
});

describe("needsReshuffle", () => {
  const sixDeckTotal = 6 * 52;
  test.each<[string, number, number, boolean]>([
    ["just above the 6-deck penetration threshold — no reshuffle", Math.ceil(sixDeckTotal * PENETRATION_THRESHOLD) + 1, 6, false],
    ["just below the 6-deck penetration threshold — reshuffle triggers", Math.floor(sixDeckTotal * PENETRATION_THRESHOLD) - 1, 6, true],
    ["empty shoe always needs a reshuffle", 0, 6, true],
    ["scales with deck count — above 25% of a 1-deck shoe", 14, 1, false],
    ["scales with deck count — below 25% of a 1-deck shoe", 12, 1, true],
  ])("%s", (_, remaining, deckCount, expected) => {
    expect(needsReshuffle(remaining, deckCount)).toBe(expected);
  });
});
