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
  expect(screen.getByText("Drag to aim · hold to fire")).toBeInTheDocument();
});

test("the slim HUD above the canvas shows a visible Bread label, flock, and goose alert only", async () => {
  render(<QuackstormPage />);
  // Visible label (distinct from the sr-only numeric count below).
  expect(screen.getByText("Bread")).toBeInTheDocument();
  expect(screen.getByText(/Bread 0 of 100/)).toBeInTheDocument();
  expect(screen.getByText("×0")).toBeInTheDocument();
  expect(screen.getByText("No geese")).toBeInTheDocument();
  expect(screen.queryByText(/Hold to fire/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: l1.choice[0].label }));
  await waitFor(() => expect(screen.queryByText(`“${l1.narrator}”`)).not.toBeInTheDocument());
  expect(screen.getByText(/Bread 0 of 100/)).toBeInTheDocument();
  expect(screen.getByText("×0")).toBeInTheDocument();
  expect(screen.getByText("No geese")).toBeInTheDocument();
});

test("picking a gate starts the level: the choice overlay goes away, the river stays", async () => {
  render(<QuackstormPage />);
  const river = document.querySelector("canvas");
  expect(river).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: l1.choice[1].label }));
  // The hook's animation loop notices the engine switched to "playing".
  await waitFor(() => expect(screen.queryByText(`“${l1.narrator}”`)).not.toBeInTheDocument());
  expect(document.querySelector("canvas")).not.toBeNull(); // the river remains
  expect(screen.getByRole("button", { name: "How to play" })).toBeInTheDocument();
});

test("the choice colours the subtractive gate red and states both short cues", () => {
  render(<QuackstormPage />);
  expect(screen.getByRole("button", { name: l1.choice[0].label }).style.backgroundColor).toBe("rgb(22, 163, 74)");
  expect(screen.getByRole("button", { name: l1.choice[1].label }).style.backgroundColor).toBe("rgb(220, 38, 38)");
  expect(screen.getByText("Triple your flock")).toBeInTheDocument();
  expect(screen.getByText("Costs 3 · angry ducks")).toBeInTheDocument();
});

test("How to play lives behind the ? header button, not a side panel", () => {
  render(<QuackstormPage />);
  expect(document.querySelector("main")!.className).not.toContain("lg:flex-row");
  expect(screen.queryByRole("dialog", { name: "How to play" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  const panel = screen.getByRole("dialog", { name: "How to play" });
  expect(panel.textContent).toContain("Drag to aim, hold to fire a duckling every 0.5s.");
  expect(panel.textContent).toContain("Pop geese before they reach the danger line.");
  expect(panel.textContent).not.toContain("−10");
});

test("the win card shows the clear time and accurate star criteria", () => {
  const { container } = render(
    <EndCard won={true} stars={3} isLastLevel={false} clearSteps={626} onReplay={() => {}} onNext={() => {}} />,
  );
  expect(container.textContent).toContain("Cleared in 0:10.");
  expect(container.textContent).toContain("danger line");
  expect(container.textContent).not.toContain("fire-rate per goose that reached the cannon");
});

test("the loss card states the goose reached the cannon", () => {
  const { container } = render(
    <EndCard won={false} stars={0} isLastLevel={false} onReplay={() => {}} onNext={() => {}} />,
  );
  expect(container.textContent).toContain("A goose reached the cannon.");
  expect(container.textContent).toContain("Pop geese before they cross the danger line.");
});

test("the header stays on one line and the page chrome never selects text on drag", () => {
  const { container } = render(<QuackstormPage />);
  expect(screen.getByRole("heading", { name: /Quackstorm/ }).classList).toContain("whitespace-nowrap");
  expect(screen.getByRole("heading", { name: /Quackstorm/ }).classList).toContain("shrink-0");
  expect(screen.getByText("Level 1 / 5").classList).toContain("whitespace-nowrap");
  expect(screen.getByText("Level 1 / 5").classList).toContain("shrink-0");
  expect((container.firstChild as HTMLElement).classList).toContain("select-none");
  expect(screen.getByLabelText("Game status").classList).toContain("select-none");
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
