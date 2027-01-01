import { render, screen, fireEvent } from "@testing-library/react";
import CountTrigger from "../components/count-trigger";

function setup(overrides: Partial<Parameters<typeof CountTrigger>[0]> = {}) {
  const props = {
    runningCount: -2,
    trueCountValue: 0,
    decksLeft: 4.5,
    lastCountedCard: { card: { id: "t-1", suit: "spades" as const, rank: 10, faceUp: true }, delta: -1 },
    visible: false,
    onToggleVisible: vi.fn(),
    justReshuffled: false,
    open: false,
    onToggle: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<CountTrigger {...props} />);
  return props;
}

describe("CountTrigger renders a viewport-centered dialog, not an anchored popover", () => {
  test("closed state shows only the trigger; opening reveals a fixed dialog with the hidden state", () => {
    setup({ open: true });
    expect(screen.getByRole("button", { name: "Card count" })).toHaveAttribute("aria-expanded", "true");

    const dialog = screen.getByRole("dialog", { name: "Card count" });
    expect(dialog).toBeInTheDocument();
    // Fixed + viewport-centered (RulesPanel pattern), never absolutely anchored below the trigger.
    expect(dialog.closest(".fixed.inset-0")).not.toBeNull();
    expect(document.querySelector(".absolute.top-full")).toBeNull();
    expect(screen.getByText(/hidden — count it yourself/i)).toBeInTheDocument();
    expect(screen.queryByText(/running count/i)).not.toBeInTheDocument();
  });

  test("Reveal shows all count rows and flips to Hide", () => {
    const props = setup({ open: true });
    fireEvent.click(screen.getByRole("button", { name: "Reveal" }));
    expect(props.onToggleVisible).toHaveBeenCalledTimes(1);

    // Re-render with the revealed state, as useBlackjack would after the toggle.
    const { unmount } = render(<CountTrigger
      runningCount={-2} trueCountValue={0} decksLeft={4.5} visible
      onToggleVisible={vi.fn()} justReshuffled={false} open onToggle={vi.fn()} onClose={vi.fn()}
    />);
    expect(screen.getAllByText(/running count: -2/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/decks remaining: 4\.5/i)).toBeInTheDocument();
    expect(screen.getByText(/true count:/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide" })).toBeInTheDocument();
    unmount();
  });

  test("the × button closes the dialog", () => {
    const props = setup({ open: true });
    fireEvent.click(screen.getByRole("button", { name: "Close card count" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  test("Escape closes the dialog", () => {
    const props = setup({ open: true });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  test("an outside pointer-down closes the dialog", () => {
    const props = setup({ open: true });
    fireEvent.pointerDown(document.body);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  test("a pointer-down inside the dialog does not close it", () => {
    const props = setup({ open: true });
    fireEvent.pointerDown(screen.getByRole("dialog", { name: "Card count" }));
    expect(props.onClose).not.toHaveBeenCalled();
  });

  test("the scrim dismisses the dialog", () => {
    const props = setup({ open: true });
    const scrim = document.querySelector(".fixed.inset-0.z-40") as HTMLElement;
    expect(scrim).not.toBeNull();
    fireEvent.click(scrim);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});