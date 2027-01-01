"use client";

import { useEffect, useRef, useState } from "react";
import { FLEET, other, shipCells, type Coord, type Seat, type ShipId } from "@game-rules/battleship";
import type { BattleshipSnapshot, ClientMessage, PublicBoard } from "@game-rules/battleship/protocol";
import { BUTTON } from "../../../components/room-lobby";
import Grid, { type CellLook } from "./grid";

const same = (a: Coord, b: Coord) => a.row === b.row && a.col === b.col;
const label = (id: ShipId) => id[0].toUpperCase() + id.slice(1);

/** Ships on a public board whose every cell has been hit. Enemy boards only ever list sunk ships. */
const sunkOn = (board: PublicBoard) => board.ships.filter(p => shipCells(p).every(s => board.shots.some(x => x.hit && same(x, s))));

function cellLook(board: PublicBoard, c: Coord, aiming: boolean, disableFired = false): CellLook {
  const shot = board.shots.find(s => same(s, c));
  const ship = board.ships.find(p => shipCells(p).some(s => same(s, c)));
  const sunk = ship && shipCells(ship).every(s => board.shots.some(x => x.hit && same(x, s)));
  if (shot?.hit) return { status: sunk ? `sunk ${ship.ship}` : "hit", mark: "✕", className: sunk ? "bg-red-900 text-red-200" : "bg-red-600 text-white", ...(disableFired ? { disabled: true } : {}) };
  if (shot) return { status: "miss", mark: "◯", className: "bg-sky-950 text-white", ...(disableFired ? { disabled: true } : {}) };
  if (aiming) return { status: "selected", mark: "◎", className: "bg-yellow-500/70 text-black" };
  if (ship) return { status: ship.ship, className: "bg-zinc-400" };
  return { status: "water", className: "bg-sky-900/70" };
}

/** Counts down locally from the server's figure, which is only sent when the turn changes. */
function useCountdown(msLeft: number | null, turn: Seat) {
  const [prev, setPrev] = useState({ msLeft, turn });
  const [left, setLeft] = useState(msLeft);
  // Adjust during render, before paint, so a fresh snapshot never shows the previous turn's
  // stale count (previously resynced in an effect, which flashed 0s for one frame). The turn is
  // part of the key: a fresh turn can carry the same 60_000 msLeft as the previous one.
  if (prev.msLeft !== msLeft || prev.turn !== turn) {
    setPrev({ msLeft, turn });
    setLeft(msLeft);
  }
  useEffect(() => {
    if (msLeft === null) return;
    const start = Date.now();
    const id = setInterval(() => setLeft(Math.max(0, msLeft - (Date.now() - start))), 1000);
    return () => clearInterval(id);
  }, [msLeft, turn]);
  return left === null ? null : Math.max(1, Math.ceil(left / 1000));
}

function sunkAnnouncement(newly: { seat: Seat; ship: ShipId }[], names: string[], mine: Seat | null): string {
  return newly.map(({ seat, ship }) => {
    const shooter = other(seat);
    if (mine === shooter) return `You sank ${names[seat]}'s ${label(ship)}!`;
    if (mine === seat) return `Your ${label(ship)} was sunk!`;
    return `${names[shooter]} sank ${names[seat]}'s ${label(ship)}!`;
  }).join(" ");
}

/** Announces ships that sink between snapshots; the first snapshot for a room seeds silently. */
function useSunkAnnouncement(room: BattleshipSnapshot, names: string[]) {
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const seenSunk = useRef<{ code: string; bySeat: Record<Seat, Set<ShipId>> } | null>(null);
  const { boards, phase, you } = room;
  useEffect(() => {
    if (phase === "placing" || seenSunk.current?.code !== room.code) {
      seenSunk.current = phase === "placing" ? null : { code: room.code, bySeat: { 0: new Set(sunkOn(boards[0]).map(p => p.ship)), 1: new Set(sunkOn(boards[1]).map(p => p.ship)) } };
      return;
    }
    const newly: { seat: Seat; ship: ShipId }[] = [];
    for (const seat of [0, 1] as Seat[]) {
      for (const p of sunkOn(boards[seat])) {
        if (!seenSunk.current.bySeat[seat].has(p.ship)) {
          seenSunk.current.bySeat[seat].add(p.ship);
          newly.push({ seat, ship: p.ship });
        }
      }
    }
    if (newly.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the announcement is derived from this snapshot's sunk-ship diff
      setAnnouncement(sunkAnnouncement(newly, names, you.seat));
    }
  }, [boards, names, phase, room.code, you.seat]);
  return announcement;
}

function aimOrFire(c: Coord, ctx: { myTurn: boolean; fired: boolean; shotsAllowed: number; aim: Coord[]; fire: (targets: Coord[]) => void; setAim: (aim: Coord[]) => void }) {
  if (!ctx.myTurn || ctx.fired) return;
  if (ctx.shotsAllowed === 1) ctx.fire([c]);
  else ctx.setAim(ctx.aim.some(x => same(x, c)) ? ctx.aim.filter(x => !same(x, c)) : ctx.aim.length < ctx.shotsAllowed ? [...ctx.aim, c] : ctx.aim);
}

function BoardSection({ heading, gridLabel, onActivate, look, board, statusLabel }: {
  heading: string; gridLabel: string; onActivate?: (c: Coord) => void; look: (c: Coord) => CellLook; board: PublicBoard; statusLabel: string;
}) {
  return (
    <section className="flex flex-col items-center gap-2 w-full max-w-[26rem]">
      <h2 className="text-sm font-bold text-zinc-300">{heading}</h2>
      <Grid label={gridLabel} onActivate={onActivate} look={look} />
      <FleetStatus board={board} labelText={statusLabel} />
    </section>
  );
}

function FleetStatus({ board, labelText }: { board: PublicBoard; labelText: string }) {
  const sunk = new Set(sunkOn(board).map(p => p.ship));
  return (
    <ul aria-label={labelText} className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-zinc-400">
      {FLEET.map(({ id }) => (
        <li key={id} className={sunk.has(id) ? "text-red-300" : undefined}>{label(id)} {sunk.has(id) ? "sunk" : "afloat"}</li>
      ))}
    </ul>
  );
}

const playerNames = (room: BattleshipSnapshot) => room.players.map((p, i) => p?.name ?? `Seat ${i + 1}`);

function BattleHeader({ statusText, seconds, announcement, myTurn, shotsAllowed, aim, onFire }: {
  statusText: string; seconds: number | null; announcement: string | null; myTurn: boolean; shotsAllowed: number; aim: Coord[]; onFire: (targets: Coord[]) => void;
}) {
  return (
    <>
      <p role="status" className="text-lg font-bold text-center">
        {statusText}
        {seconds !== null && <span className="ml-2 text-sm font-normal text-zinc-400">{seconds}s left</span>}
      </p>
      <div data-testid="sunk-announcement-slot" className="flex h-6 items-center justify-center">
        {announcement && (
          <p role="status" aria-live="polite" data-testid="sunk-announcement" className="text-base leading-6 font-bold text-red-300 text-center">
            {announcement}
          </p>
        )}
      </div>
      {myTurn && shotsAllowed > 1 && (
        <button type="button" disabled={aim.length !== shotsAllowed} onClick={() => onFire(aim)}
          className={`${BUTTON} bg-red-600 hover:bg-red-700 text-white`}>
          Fire salvo ({aim.length}/{shotsAllowed})
        </button>
      )}
    </>
  );
}

function status(room: BattleshipSnapshot, names: string[]): string {
  const { phase, turn, winner, you } = room;
  const name = (s: Seat) => (you.seat === s ? "You" : names[s]);
  if (phase === "placing") return "Waiting for both fleets to be placed";
  if (phase === "over") return winner === you.seat ? "You won!" : `${name(winner!)} won`;
  if (turn !== you.seat) return `${names[turn]}'s turn`;
  return room.shotsAllowed > 1 ? `Your turn: fire ${room.shotsAllowed} shots` : "Your turn: fire!";
}

export default function Battle({ room, send }: { room: BattleshipSnapshot; send: (m: ClientMessage) => void }) {
  const [aimed, setAim] = useState<Coord[]>([]);
  const seconds = useCountdown(room.turnMsLeft, room.turn);
  const { you, boards, phase, turn, shotsAllowed } = room;
  const names = playerNames(room);
  const announcement = useSunkAnnouncement(room, names);
  const mine = you.seat;
  const foe: Seat = mine === 1 ? 0 : 1;
  const myTurn = phase === "playing" && turn === mine;
  // Aimed cells drop out once fired on, so a landed salvo clears itself.
  const aim = aimed.filter(c => !boards[foe].shots.some(s => same(s, c)));

  const fire = (targets: Coord[]) => send({ type: "fire", targets });
  const target = (c: Coord) => aimOrFire(c, { myTurn, fired: boards[foe].shots.some(s => same(s, c)), shotsAllowed, aim, fire, setAim });

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-4xl">
      <BattleHeader statusText={status(room, names)} seconds={seconds}
        announcement={phase === "placing" ? null : announcement} myTurn={myTurn} shotsAllowed={shotsAllowed} aim={aim} onFire={fire} />
      <div className="flex flex-col lg:flex-row gap-6 w-full items-center lg:items-start justify-center">
        <BoardSection heading={mine === null ? `${names[1]}'s waters` : `Enemy waters (${names[foe]})`}
          gridLabel={mine === null ? `${names[1]}'s board` : "Enemy board"} onActivate={myTurn ? target : undefined}
          look={c => cellLook(boards[foe], c, aim.some(a => same(a, c)), true)} board={boards[foe]}
          statusLabel={mine === null ? `${names[foe]}'s fleet status` : "Enemy fleet status"} />
        <BoardSection heading={mine === null ? `${names[0]}'s waters` : "Your fleet"}
          gridLabel={mine === null ? `${names[0]}'s board` : "Your board"}
          look={c => cellLook(boards[mine ?? 0], c, false)} board={boards[mine ?? 0]}
          statusLabel={mine === null ? `${names[mine ?? 0]}'s fleet status` : "Your fleet status"} />
      </div>
      {phase === "over" && mine !== null && (
        <button type="button" onClick={() => send({ type: "rematch" })} className={`${BUTTON} bg-yellow-500 hover:bg-yellow-600 text-black`}>
          Play again
        </button>
      )}
    </div>
  );
}
