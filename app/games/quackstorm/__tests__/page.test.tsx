import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LEVELS } from "@game-rules/quackstorm";
import QuackstormPage from "../page";
import EndCard from "../components/end-card";

// jsdom has no ResizeObserver (the canvas fit loop) — the fit callback only
// writes canvas.width/height, so a no-op observer is a faithful stand-in.
class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// A chainable no-op 2d context: every draw call returns a context again, every
// property read a no-op function, every write accepted.
function fakeCtx(): CanvasRenderingContext2D {
  const target = function () {};
  return new Proxy(target, {
    get: () => () => fakeCtx(),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => fakeCtx());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const l1 = LEVELS[0];

test("the page opens in the fake-ad choice: narrator, both gates, the controls hint", () => {
  render(<QuackstormPage />);
  expect(screen.getByRole("heading", { name: /Quackstorm/ })).toBeInTheDocument();
  expect(screen.getByText("Level 1 / 5")).toBeInTheDocument();
  // The level's own narrator and both opener labels, verbatim from the config.
  expect(screen.getByText(`“${l1.narrator}”`)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: l1.choice[0].label })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: l1.choice[1].label })).toBeInTheDocument();
  expect(screen.getByText("Drag to aim · hold to fire — one duckling every 0.5s")).toBeInTheDocument();
});

test("the HUD above the canvas explains bread, ducks, goose threat, and firing", async () => {
  render(<QuackstormPage />);
  expect(screen.getByText("Bread")).toBeInTheDocument();
  expect(screen.getByText(/Ducks on river/)).toBeInTheDocument();
  expect(screen.getByText(/No geese on the river/)).toBeInTheDocument();
  expect(screen.getByText(/Hold to fire/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: l1.choice[0].label }));
  await waitFor(() => expect(screen.queryByText(`“${l1.narrator}”`)).not.toBeInTheDocument());
  expect(screen.getByText("Bread")).toBeInTheDocument();
  expect(screen.getByText(/Ducks on river/)).toBeInTheDocument();
  expect(screen.getByText(/Hold to fire/)).toBeInTheDocument();
});

test("picking a gate starts the level: the choice overlay goes away, the river stays", async () => {
  render(<QuackstormPage />);
  const river = document.querySelector("canvas");
  expect(river).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: l1.choice[1].label }));
  // The hook's animation loop notices the engine switched to "playing".
  await waitFor(() => expect(screen.queryByText(`“${l1.narrator}”`)).not.toBeInTheDocument());
  expect(document.querySelector("canvas")).not.toBeNull(); // the river (and "How to play") remain
  expect(screen.getByText("How to play")).toBeInTheDocument();
});

test("the choice colours the subtractive gate red and states both consequences", () => {
  render(<QuackstormPage />);
  expect(screen.getByRole("button", { name: l1.choice[0].label }).style.backgroundColor).toBe("rgb(22, 163, 74)");
  expect(screen.getByRole("button", { name: l1.choice[1].label }).style.backgroundColor).toBe("rgb(220, 38, 38)");
  expect(screen.getByText("Multiplies the flock by 3")).toBeInTheDocument();
  expect(screen.getByText("Eats the first 3; survivors turn angry and hit harder")).toBeInTheDocument();
});

test("How to play matches the actual gate values and mystery pool", () => {
  render(<QuackstormPage />);
  const panel = screen.getByText("How to play").parentElement!;
  expect(panel.textContent).toContain("−10 appears only on Level 5");
  expect(panel.textContent).toContain("×3");
  expect(panel.textContent).toContain("never a");
  expect(panel.textContent).toContain("÷2");
  expect(panel.className).toContain("lg:flex-1");
  expect(document.querySelector("main")!.className).toContain("lg:flex-row");
});

test("the canvas, choice overlay, and end card never select text on drag", () => {
  const { unmount } = render(<QuackstormPage />);
  expect(document.querySelector("canvas")!.classList).toContain("select-none");
  expect(screen.getByText(`“${l1.narrator}”`).parentElement!.classList).toContain("select-none");
  unmount();
  const { container } = render(<EndCard won={false} stars={0} isLastLevel={false} onReplay={() => {}} onNext={() => {}} />);
  expect((container.firstChild as HTMLElement).classList).toContain("select-none");
});

test("Restart returns to the choice for the same level", async () => {
  render(<QuackstormPage />);
  fireEvent.click(screen.getByRole("button", { name: l1.choice[0].label }));
  await waitFor(() => expect(screen.queryByText(`“${l1.narrator}”`)).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(screen.getByText(`“${l1.narrator}”`)).toBeInTheDocument();
  expect(screen.getByText("Level 1 / 5")).toBeInTheDocument();
});
