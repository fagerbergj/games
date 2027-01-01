import { getCardHighlightClass } from "../lib/positions";
import type { Card } from "../lib/types";

const card = (rank: number, id: string): Card => ({ id, suit: "spades", rank, faceUp: true });

describe("getCardHighlightClass", () => {
  it("returns green for a face card in its required slot", () => {
    expect(getCardHighlightClass(card(13, "k"), 0, 0)).toBe("ring-2 ring-green-400");
    expect(getCardHighlightClass(card(12, "q"), 0, 1)).toBe("ring-2 ring-green-400");
    expect(getCardHighlightClass(card(11, "j"), 1, 0)).toBe("ring-2 ring-green-400");
  });

  it("returns amber for a number card blocking a face-card slot", () => {
    expect(getCardHighlightClass(card(5, "five"), 0, 0)).toBe("ring-2 ring-amber-400");
    expect(getCardHighlightClass(card(10, "ten"), 3, 2)).toBe("ring-2 ring-amber-400");
    expect(getCardHighlightClass(card(1, "ace"), 2, 3)).toBe("ring-2 ring-amber-400");
  });

  it("returns red only for a face card in a wrong face slot", () => {
    expect(getCardHighlightClass(card(12, "q"), 0, 0)).toBe("ring-2 ring-red-500");
    expect(getCardHighlightClass(card(13, "k"), 0, 1)).toBe("ring-2 ring-red-500");
    expect(getCardHighlightClass(card(11, "j"), 3, 2)).toBe("ring-2 ring-red-500");
  });

  it("returns no ring in the center or for an empty cell", () => {
    expect(getCardHighlightClass(card(5, "five"), 1, 1)).toBe("");
    expect(getCardHighlightClass(card(13, "k"), 2, 2)).toBe("");
    expect(getCardHighlightClass(null, 0, 0)).toBe("");
    expect(getCardHighlightClass(undefined, 0, 0)).toBe("");
  });
});