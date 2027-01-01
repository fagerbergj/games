import { gateColor } from "../lib/draw";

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