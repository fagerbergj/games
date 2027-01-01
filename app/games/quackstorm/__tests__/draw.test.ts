import { chooseGate, createLevel, type QuackstormState } from "@game-rules/quackstorm";
import { drawGame, gateColor } from "../lib/draw";

test("gateColor keeps unrevealed mystery eggs violet", () => {
  expect(gateColor(null, false)).toBe("#7c3aed");
  expect(gateColor({ kind: "mul", value: 2 }, false)).toBe("#7c3aed");
});

test("gateColor styles revealed subtractive gates danger red", () => {
  expect(gateColor({ kind: "sub", value: 3 }, true)).toBe("#dc2626");
  expect(gateColor({ kind: "sub", value: 10 }, true)).toBe("#dc2626");
});

test("gateColor styles revealed growth gates green and dividing gates amber", () => {
  expect(gateColor({ kind: "mul", value: 2 }, true)).toBe("#15803d");
  expect(gateColor({ kind: "add", value: 5 }, true)).toBe("#15803d");
  expect(gateColor({ kind: "div", value: 2 }, true)).toBe("#d97706");
});

/** A recording no-op 2d context: captures every fillText, returns a fixed
 * measureText width, and accepts every other draw call / property write. */
function recordingCtx(texts: string[]): CanvasRenderingContext2D {
  const target = function () {};
  return new Proxy(target, {
    get: (_t, prop) => {
      if (prop === "measureText") return () => ({ width: 100 });
      if (prop === "createLinearGradient") return () => ({ addColorStop: () => {} });
      if (prop === "fillText") return (text: string) => texts.push(text);
      return () => {};
    },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
}

function stateWithGeese(geese: QuackstormState["geese"]): QuackstormState {
  return { ...chooseGate(createLevel(1, 7), 0), geese };
}

test("drawGame draws the DANGER band and does not throw for an off-canvas goose", () => {
  const texts: string[] = [];
  expect(() => drawGame(recordingCtx(texts), 440, 733, stateWithGeese([{ id: 1, x: 50, y: -9 }]))).not.toThrow();
  expect(texts).toContain("DANGER");
  expect(texts.some((t) => t.includes("to cannon"))).toBe(true);
});

test("drawGame draws a nearest-goose ETA tag for a goose in the danger zone", () => {
  const texts: string[] = [];
  drawGame(recordingCtx(texts), 440, 733, stateWithGeese([{ id: 1, x: 50, y: 85 }]));
  expect(texts).toContain("DANGER");
  expect(texts).toContain("9 to cannon · ~0.4s");
});

test("drawGame draws no ETA tag when there are no geese", () => {
  const texts: string[] = [];
  drawGame(recordingCtx(texts), 440, 733, stateWithGeese([]));
  expect(texts).toContain("DANGER");
  expect(texts.some((t) => t.includes("to cannon"))).toBe(false);
});