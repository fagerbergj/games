import { render, screen, fireEvent } from "@testing-library/react";
import HowToPlay from "../components/how-to-play";

test("the ? button opens the rules popover with short bullets", () => {
  render(<HowToPlay />);
  const button = screen.getByRole("button", { name: "How to play" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("dialog", { name: "How to play" })).not.toBeInTheDocument();

  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("dialog", { name: "How to play" })).toBeInTheDocument();
  expect(screen.getByText(/Drag to aim, hold to fire a duckling every 0\.5s/)).toBeInTheDocument();
  expect(screen.getByText(/lily-pad gates to grow your flock/)).toBeInTheDocument();
  expect(screen.getByText(/Pop geese before they reach the danger line/)).toBeInTheDocument();
  expect(screen.getByText(/Fill the bread meter for a Big Mama/)).toBeInTheDocument();
});

test("the popover is anchored to the header and viewport-constrained", () => {
  render(<HowToPlay />);
  fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  const panel = screen.getByRole("dialog", { name: "How to play" });
  expect(panel.className).toContain("right-0");
  expect(panel.className).toContain("w-[min(320px,calc(100vw-2rem))]");
  expect(panel.className).toContain("max-h-[calc(100dvh-2rem)]");
  expect(panel.className).toContain("overflow-y-auto");
});

test("the popover closes on Escape", () => {
  render(<HowToPlay />);
  fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  expect(screen.getByRole("dialog", { name: "How to play" })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "How to play" })).not.toBeInTheDocument();
});

test("the popover closes on the × button", () => {
  render(<HowToPlay />);
  fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  fireEvent.click(screen.getByRole("button", { name: "Close help" }));
  expect(screen.queryByRole("dialog", { name: "How to play" })).not.toBeInTheDocument();
});

test("the popover closes on outside pointer-down", () => {
  render(<HowToPlay />);
  fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  expect(screen.getByRole("dialog", { name: "How to play" })).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog", { name: "How to play" })).not.toBeInTheDocument();
});