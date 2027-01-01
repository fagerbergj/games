import { clampPopoverLeft } from "../components/count-trigger";

describe("clampPopoverLeft", () => {
  test("right-aligns to the trigger when there is room", () => {
    expect(clampPopoverLeft(800, 288, 1280)).toBe(512);
  });

  test("clamps to the viewport edge when the trigger is near the right edge", () => {
    expect(clampPopoverLeft(388, 288, 390)).toBe(94); // 390 - 288 - 8
  });

  test("clamps to the left margin when a wrapped, centred trigger would push the panel off-screen", () => {
    // The 390px betting case: trigger right edge at 262, panel 288 wide.
    expect(clampPopoverLeft(262, 288, 390)).toBe(8);
  });

  test("never returns a negative left edge", () => {
    expect(clampPopoverLeft(100, 288, 390)).toBe(8);
  });
});