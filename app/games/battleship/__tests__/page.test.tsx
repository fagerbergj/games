import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { FLEET, createGame, fire, placeFleet, placementError, type BattleshipState, type Placement, type Seat } from "@game-rules/battleship";
import { publicBoards, turnShots, type BattleshipSnapshot, type ServerMessage } from "@game-rules/battleship/protocol";
import BattleshipPage from "../page";

class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket;
  static count = 0;
  readyState = 0;
  sent: { type: string; [k: string]: unknown }[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.last = this;
    FakeSocket.count++;
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    act(() => this.onopen?.());
  }
  /** The socket dropping before (or after) joining. */
  drop() {
    this.readyState = 3;
    act(() => this.onclose?.());
  }
  fail() {
    act(() => this.onerror?.());
  }
  push(m: ServerMessage) {
    act(() => this.onmessage?.({ data: JSON.stringify(m) }));
  }
}

const ROWS: Placement[] = FLEET.map((s, i) => ({ ship: s.id, row: i, col: 0, vertical: false }));
const COLS: Placement[] = FLEET.map((s, i) => ({ ship: s.id, row: 0, col: 5 + i, vertical: true }));

function ok(s: BattleshipState | string): BattleshipState {
  if (typeof s === "string") throw new Error(s);
  return s;
}

const playing = (salvo = false) => ok(placeFleet(ok(placeFleet(createGame({ salvo }), 0, ROWS)), 1, COLS));

function snapshot(state: BattleshipState, seat: Seat | null = 0, extra: Partial<BattleshipSnapshot> = {}): BattleshipSnapshot {
  return {
    code: "K7QX2M", you: { seat, isHost: seat === 0 },
    players: [{ name: "Ann", connected: true, host: true }, { name: "Bob", connected: true, host: false }],
    phase: state.phase, salvo: state.salvo, turn: state.turn, winner: state.winner,
    shotsAllowed: turnShots(state), turnMsLeft: state.phase === "playing" ? 60_000 : null,
    boards: publicBoards(state, seat), ...extra,
  };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("WebSocket", FakeSocket);
});
afterEach(() => vi.unstubAllGlobals());

function enter(state: BattleshipState, seat: Seat | null = 0) {
  render(<BattleshipPage />);
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
  fireEvent.click(screen.getByRole("button", { name: "Create room" }));
  const ws = FakeSocket.last;
  ws.open();
  expect(ws.sent).toEqual([{ type: "create", name: "Ann", game: "battleship" }]);
  ws.push({ type: "joined", code: "K7QX2M", token: "tok" });
  ws.push({ type: "state", room: snapshot(state, seat) });
  return ws;
}

const cell = (grid: string, name: string) => within(screen.getByRole("grid", { name: grid })).getByRole("button", { name: new RegExp(`^${name},`) });

describe("lobby", () => {
  test("hints the name and room-code requirements and disables Create/Join for an empty or whitespace name", () => {
    render(<BattleshipPage />);
    expect(screen.getByText("Enter your name to create or join a room.")).toBeInTheDocument();
    expect(screen.getByText("Enter the 6-character room code shared by the host.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create room" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "Create room" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    expect(screen.getByRole("button", { name: "Create room" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
  });

  test("Join needs a valid 6-character code, then sends the trimmed name and uppercased code", () => {
    render(<BattleshipPage />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: " Ann " } });
    const code = screen.getByLabelText("Room code");
    fireEvent.change(code, { target: { value: "K7QX" } });
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    fireEvent.change(code, { target: { value: "K7QX20" } }); // 0 is not in the room-code alphabet
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    fireEvent.change(code, { target: { value: "k7qx2m" } });
    expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    const ws = FakeSocket.last;
    ws.open();
    expect(ws.sent).toEqual([{ type: "join", code: "K7QX2M", name: "Ann", game: "battleship" }]);
  });

  test("connecting disables the lobby, shows a status, and a second click opens no second socket", () => {
    const start = FakeSocket.count;
    render(<BattleshipPage />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Create room" }));
    expect(FakeSocket.count).toBe(start + 1);
    expect(screen.getByRole("status")).toHaveTextContent("Connecting…");
    expect(screen.getByRole("button", { name: "Create room" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    expect(screen.getByLabelText("Your name")).toBeDisabled();
    expect(screen.getByLabelText("Room code")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Create room" }));
    expect(FakeSocket.count).toBe(start + 1);
  });

  test("a socket that closes before joining shows an error and re-enables the lobby", () => {
    render(<BattleshipPage />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Create room" }));
    FakeSocket.last.drop();
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the game server");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Create room" })).toBeEnabled();
  });

  test("a socket error clears the connecting state before the close lands", () => {
    render(<BattleshipPage />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Create room" }));
    FakeSocket.last.fail();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Create room" })).toBeEnabled();
  });

  test("a server error before joining clears the connecting state", () => {
    render(<BattleshipPage />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Create room" }));
    const ws = FakeSocket.last;
    ws.open();
    ws.push({ type: "error", message: "no such room" });
    expect(screen.getByRole("alert")).toHaveTextContent("no such room");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Create room" })).toBeEnabled();
  });

  test("shows the How to Play summary and the full ship roster from FLEET", () => {
    render(<BattleshipPage />);
    const info = screen.getByRole("region", { name: "How to play" });
    expect(within(info).getByText(/Place all five ships/)).toBeInTheDocument();
    expect(within(info).getByText(/Sink all five enemy ships/)).toBeInTheDocument();
    expect(within(info).getByText(/salvo/)).toBeInTheDocument();
    for (const { id, length } of FLEET) {
      expect(within(info).getByText(id[0].toUpperCase() + id.slice(1))).toBeInTheDocument();
      expect(within(info).getAllByText(`${length} cells`)).not.toHaveLength(0);
    }
    expect(within(info).getAllByText("3 cells")).toHaveLength(2);
  });
});

describe("placement", () => {
  test("shows the room code, a labelled 10x10 board and the host's salvo switch", () => {
    const ws = enter(createGame());
    expect(screen.getByTestId("room-code")).toHaveTextContent("K7QX2M");
    expect(within(screen.getByRole("grid", { name: "Your fleet: placement" })).getAllByRole("button")).toHaveLength(100);
    fireEvent.click(screen.getByRole("checkbox", { name: /Salvo/ }));
    expect(ws.sent.at(-1)).toEqual({ type: "salvo", on: true });
  });

  test("click a ship then a cell to place it, R to rotate, and Ready stays off until the fleet is complete", () => {
    enter(createGame());
    const ready = screen.getByRole("button", { name: "Ready" });
    fireEvent.click(screen.getByRole("button", { name: /destroyer/ }));
    fireEvent.keyDown(cell("Your fleet: placement", "A1"), { key: "r" });
    expect(screen.getByRole("button", { name: /Rotate \(vertical\)/ })).toBeInTheDocument();
    fireEvent.click(cell("Your fleet: placement", "C3"));
    expect(cell("Your fleet: placement", "C4")).toHaveAccessibleName("C4, destroyer");
    expect(ready).toBeDisabled();
  });

  test("a ship that would run off the board isn't placed", () => {
    enter(createGame());
    fireEvent.mouseEnter(cell("Your fleet: placement", "H1")); // carrier would need H1-L1
    expect(cell("Your fleet: placement", "H1")).toHaveAccessibleName("H1, doesn't fit");
    fireEvent.click(cell("Your fleet: placement", "H1"));
    fireEvent.mouseLeave(screen.getByRole("grid", { name: "Your fleet: placement" }));
    expect(cell("Your fleet: placement", "H1")).toHaveAccessibleName("H1, water");
  });

  test("clicking an occupied cell with another ship selected rejects the placement and keeps the placed ship", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    fireEvent.click(cell(grid, "A1")); // carrier, horizontal A1-E1
    fireEvent.click(screen.getByRole("button", { name: /battleship/ }));
    fireEvent.click(cell(grid, "A1")); // occupied anchor
    expect(screen.getByText(/Battleship can't be placed at A1/)).toBeInTheDocument();
    expect(screen.getByText(/overlaps Carrier/)).toBeInTheDocument();
    fireEvent.mouseLeave(screen.getByRole("grid", { name: grid }));
    expect(cell(grid, "B1")).toHaveAccessibleName("B1, carrier");
    expect(screen.getByRole("button", { name: /battleship/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("pointerdown + click on an occupied cell with an auto-selected ship rejects and keeps the placed ship", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    fireEvent.click(cell(grid, "C1")); // carrier C1-G1; battleship auto-selected, no ship-list click
    fireEvent.pointerDown(cell(grid, "C1"));
    fireEvent.click(cell(grid, "C1")); // occupied anchor
    expect(screen.getByText(/Battleship can't be placed at C1/)).toBeInTheDocument();
    expect(screen.getByText(/overlaps Carrier/)).toBeInTheDocument();
    fireEvent.pointerDown(cell(grid, "D1"));
    fireEvent.click(cell(grid, "D1")); // occupied non-anchor cell
    expect(screen.getByText(/Battleship can't be placed at D1/)).toBeInTheDocument();
    fireEvent.mouseLeave(screen.getByRole("grid", { name: grid }));
    expect(cell(grid, "C1")).toHaveAccessibleName("C1, carrier");
    expect(cell(grid, "D1")).toHaveAccessibleName("D1, carrier");
    expect(screen.getByRole("button", { name: /battleship/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("pointerdown + click on an occupied cell with an explicitly selected ship also rejects", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    fireEvent.click(cell(grid, "A1")); // carrier, horizontal A1-E1
    fireEvent.click(screen.getByRole("button", { name: /battleship/ }));
    fireEvent.pointerDown(cell(grid, "A1"));
    fireEvent.click(cell(grid, "A1")); // occupied anchor
    expect(screen.getByText(/Battleship can't be placed at A1/)).toBeInTheDocument();
    fireEvent.mouseLeave(screen.getByRole("grid", { name: grid }));
    expect(cell(grid, "B1")).toHaveAccessibleName("B1, carrier");
    expect(screen.getByRole("button", { name: /battleship/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("a free anchor whose footprint overlaps a placed ship is rejected", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    fireEvent.click(cell(grid, "B2")); // carrier, horizontal B2-F2; battleship auto-selected
    fireEvent.click(cell(grid, "A2")); // free anchor, footprint A2-E2 overlaps the carrier
    expect(screen.getByText(/Battleship can't be placed at A2/)).toBeInTheDocument();
    fireEvent.mouseLeave(screen.getByRole("grid", { name: grid }));
    expect(cell(grid, "B2")).toHaveAccessibleName("B2, carrier");
    expect(cell(grid, "A2")).toHaveAccessibleName("A2, water");
  });

  test("dragging a placed ship selects it, so clicking its cell picks it up", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    const ships = screen.getByRole("list", { name: "Ships" });
    fireEvent.click(within(ships).getByRole("button", { name: /destroyer/ }));
    fireEvent.keyDown(cell(grid, "A1"), { key: "r" });
    fireEvent.click(cell(grid, "A1")); // vertical destroyer on A1+A2
    expect(cell(grid, "A2")).toHaveAccessibleName("A2, destroyer");
    fireEvent.dragStart(within(ships).getByRole("button", { name: /destroyer/ }), { dataTransfer: { setData: () => {} } });
    fireEvent.click(cell(grid, "A1"));
    expect(cell(grid, "A1")).toHaveAccessibleName("A1, water");
    expect(cell(grid, "A2")).toHaveAccessibleName("A2, water");
  });

  test("ship buttons reserve a checkmark slot before and after Random, so the list does not rewrap", () => {
    enter(createGame());
    const ships = screen.getByRole("list", { name: "Ships" });
    const marks = () => within(ships).getAllByRole("button").map(b => b.querySelector("span"));
    expect(marks()).toHaveLength(FLEET.length);
    for (const mark of marks()) {
      expect(mark).toHaveTextContent("✓");
      expect(mark).toHaveClass("invisible"); // reserved, but not shown, before any ship is placed
    }
    fireEvent.click(screen.getByRole("button", { name: "Random" }));
    for (const mark of marks()) {
      expect(mark).toHaveTextContent("✓");
      expect(mark).not.toHaveClass("invisible");
    }
  });

  test("Random then Ready sends a legal fleet", () => {
    const ws = enter(createGame());
    fireEvent.click(screen.getByRole("button", { name: "Random" }));
    fireEvent.click(screen.getByRole("button", { name: "Ready" }));
    const sent = ws.sent.at(-1)!;
    expect(sent.type).toBe("place");
    expect(placementError(sent.fleet as Placement[])).toBeNull();
  });

  test("clicking a placed ship, or its done button, picks it up in its own orientation", () => {
    enter(createGame());
    const grid = "Your fleet: placement";
    const ships = screen.getByRole("list", { name: "Ships" });
    fireEvent.click(within(ships).getByRole("button", { name: /destroyer/ }));
    fireEvent.keyDown(cell(grid, "A1"), { key: "r" });
    fireEvent.click(cell(grid, "A1")); // vertical destroyer on A1+A2
    expect(cell(grid, "A2")).toHaveAccessibleName("A2, destroyer");
    fireEvent.keyDown(cell(grid, "A1"), { key: "r" }); // back to horizontal
    fireEvent.dragStart(within(ships).getByRole("button", { name: /destroyer/ }), { dataTransfer: { setData: () => {} } }); // select it to move it
    fireEvent.click(cell(grid, "A1"));
    expect(cell(grid, "A1")).toHaveAccessibleName("A1, water");
    expect(cell(grid, "A2")).toHaveAccessibleName("A2, water");
    fireEvent.click(cell(grid, "D4")); // picking up restored vertical
    expect(cell(grid, "D5")).toHaveAccessibleName("D5, destroyer");
    expect(cell(grid, "E4")).toHaveAccessibleName("E4, water");
    fireEvent.click(within(ships).getByRole("button", { name: /destroyer/ }));
    expect(cell(grid, "D4")).toHaveAccessibleName("D4, water");
    expect(within(ships).getByRole("button", { name: /destroyer/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("arrow keys move focus across the board", () => {
    enter(createGame());
    const a1 = cell("Your fleet: placement", "A1");
    a1.focus();
    fireEvent.keyDown(a1, { key: "ArrowRight" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cell("Your fleet: placement", "B2"));
    expect(document.activeElement).toHaveAttribute("tabindex", "0");
    expect(a1).toHaveAttribute("tabindex", "-1");
  });
});

describe("battle", () => {
  test("on your turn, clicking enemy water fires; the clock shows", () => {
    const ws = enter(playing());
    expect(screen.getByRole("status")).toHaveTextContent("Your turn: fire!");
    expect(screen.getByRole("status")).toHaveTextContent("60s left");
    fireEvent.click(cell("Enemy board", "J1"));
    expect(ws.sent.at(-1)).toEqual({ type: "fire", targets: [{ row: 0, col: 9 }] });
  });

  test("off turn the enemy board is read-only", () => {
    const ws = enter(ok(fire(playing(), 0, [{ row: 9, col: 9 }])));
    expect(screen.getByRole("status")).toHaveTextContent("Bob's turn");
    fireEvent.click(cell("Enemy board", "A1"));
    expect(ws.sent.at(-1)?.type).toBe("create");
  });

  test("the enemy board shows hits, misses and only sunk ships; your board shows your fleet", () => {
    let g = playing();
    for (const [r, c] of [[0, 9], [9, 9], [1, 9], [9, 8], [0, 8]]) g = ok(fire(g, g.turn, [{ row: r, col: c }]));
    enter(g);
    expect(cell("Enemy board", "J1")).toHaveAccessibleName("J1, sunk destroyer");
    expect(cell("Enemy board", "I1")).toHaveAccessibleName("I1, hit");
    expect(cell("Enemy board", "I2")).toHaveAccessibleName("I2, water");
    expect(cell("Your board", "A1")).toHaveAccessibleName("A1, carrier");
    expect(cell("Your board", "J10")).toHaveAccessibleName("J10, miss");
  });

  test("sinking a ship announces it to the shooter and shows it sunk in the fleet tracker", () => {
    const ws = enter(playing());
    expect(screen.getByTestId("sunk-announcement-slot")).toBeInTheDocument(); // reserved before any sink, so boards do not jump
    expect(screen.queryByTestId("sunk-announcement")).toBeNull();
    ws.push({ type: "state", room: snapshot(ok(fire(playing(), 0, [{ row: 0, col: 9 }])), 0) });
    expect(screen.queryByTestId("sunk-announcement")).toBeNull(); // only one hit so far
    const afterBob = ok(fire(ok(fire(playing(), 0, [{ row: 0, col: 9 }])), 1, [{ row: 9, col: 9 }]));
    ws.push({ type: "state", room: snapshot(afterBob, 0) });
    ws.push({ type: "state", room: snapshot(ok(fire(afterBob, 0, [{ row: 1, col: 9 }])), 0) });
    expect(within(screen.getByTestId("sunk-announcement-slot")).getByTestId("sunk-announcement")).toHaveTextContent("You sank Bob's Destroyer!");
    const enemy = screen.getByRole("list", { name: "Enemy fleet status" });
    expect(within(enemy).getByText("Destroyer sunk")).toBeInTheDocument();
    expect(within(enemy).getByText("Carrier afloat")).toBeInTheDocument();
  });

  test("sinking a ship announces it to the victim", () => {
    const ws = enter(playing(), 1);
    ws.push({ type: "state", room: snapshot(ok(fire(playing(), 0, [{ row: 0, col: 9 }])), 1) });
    const afterBob = ok(fire(ok(fire(playing(), 0, [{ row: 0, col: 9 }])), 1, [{ row: 9, col: 9 }]));
    ws.push({ type: "state", room: snapshot(afterBob, 1) });
    ws.push({ type: "state", room: snapshot(ok(fire(afterBob, 0, [{ row: 1, col: 9 }])), 1) });
    expect(screen.getByTestId("sunk-announcement")).toHaveTextContent("Your Destroyer was sunk!");
    expect(within(screen.getByRole("list", { name: "Your fleet status" })).getByText("Destroyer sunk")).toBeInTheDocument();
  });

  test("misses show a large ring, and already-fired enemy cells are disabled", () => {
    let g = playing();
    g = ok(fire(g, 0, [{ row: 0, col: 8 }])); // hit on Bob's submarine
    g = ok(fire(g, 1, [{ row: 9, col: 9 }])); // miss on Ann's board
    g = ok(fire(g, 0, [{ row: 9, col: 9 }])); // miss on Bob's board
    const ws = enter(g);
    expect(cell("Enemy board", "I1")).toBeDisabled();
    expect(cell("Enemy board", "J10")).toHaveTextContent("◯");
    expect(cell("Enemy board", "J10")).toBeDisabled();
    expect(cell("Enemy board", "J10")).toHaveClass("cursor-default");
    expect(cell("Your board", "J10")).toHaveTextContent("◯");
    expect(cell("Your board", "J10")).not.toBeDisabled(); // own board stays inspectable
    const sentBefore = ws.sent.length;
    fireEvent.click(cell("Enemy board", "J10"));
    expect(ws.sent).toHaveLength(sentBefore);
  });

  test("arrow keys skip disabled enemy cells", () => {
    enter(ok(fire(playing(), 0, [{ row: 0, col: 8 }]))); // I1 is a disabled hit
    const h1 = cell("Enemy board", "H1");
    h1.focus();
    fireEvent.keyDown(h1, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell("Enemy board", "J1"));
  });

  test("the countdown resets to a fresh turn without dropping to 0s", () => {
    vi.useFakeTimers();
    try {
      const ws = enter(playing());
      expect(screen.getByRole("status")).toHaveTextContent("60s left");
      act(() => { vi.advanceTimersByTime(59_000); });
      expect(screen.getByRole("status")).toHaveTextContent("1s left");
      ws.push({ type: "state", room: snapshot(ok(fire(playing(), 0, [{ row: 9, col: 9 }])), 0) });
      expect(screen.getByRole("status")).toHaveTextContent("60s left");
    } finally {
      vi.useRealTimers();
    }
  });

  test("salvo: pick as many cells as you have ships afloat, then fire them together", () => {
    const ws = enter(playing(true));
    const fireButton = () => screen.getByRole("button", { name: /Fire salvo/ });
    for (const name of ["A1", "B1", "C1", "D1"]) fireEvent.click(cell("Enemy board", name));
    fireEvent.click(cell("Enemy board", "D1")); // un-aim
    expect(fireButton()).toBeDisabled();
    fireEvent.click(cell("Enemy board", "E1"));
    fireEvent.click(cell("Enemy board", "F1"));
    fireEvent.click(fireButton());
    expect(ws.sent.at(-1)).toEqual({ type: "fire", targets: [0, 1, 2, 4, 5].map(col => ({ row: 0, col })) });
  });

  test("game over names the winner and offers a rematch", () => {
    const ws = enter({ ...playing(), phase: "over", winner: 0 });
    expect(screen.getByRole("status")).toHaveTextContent("You won!");
    expect(cell("Enemy board", "F1")).toHaveAccessibleName("F1, carrier");
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    expect(ws.sent.at(-1)).toEqual({ type: "rematch" });
  });

  test("when the opponent leaves mid-game the header says so, not 'waiting for an opponent'", () => {
    const ws = enter(playing());
    const over: BattleshipState = { ...playing(), phase: "over", winner: 0 };
    ws.push({ type: "state", room: snapshot(over, 0, { players: [{ name: "Ann", connected: true, host: true }, null] }) });
    expect(screen.getByText("Opponent left")).toBeInTheDocument();
    expect(screen.queryByText(/Waiting for an opponent/)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("You won!");
  });

  test("a spectator sees both boards with neither fleet", () => {
    enter(playing(), null);
    expect(screen.getByText("You're watching.")).toBeInTheDocument();
    expect(cell("Ann's board", "A1")).toHaveAccessibleName("A1, water");
    expect(cell("Bob's board", "F1")).toHaveAccessibleName("F1, water");
  });
});
