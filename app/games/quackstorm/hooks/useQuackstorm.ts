"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  chooseGate, createLevel, gooseThreat, levelCount, setAim, setHolding, step,
  type GateOp, type GooseThreat, type QuackstormState, type Phase,
} from "@game-rules/quackstorm";
import { drawGame } from "../lib/draw";

const STEP_MS = 1000 / 60;
const MAX_LAG_MS = 250;
/** HUD snapshot cadence: every 6 steps (~100ms), never every frame. */
const HUD_EVERY_STEPS = 6;

/** Throttled HUD snapshot: plain values derived from one engine state. */
export interface QuackstormHud {
  bread: number;
  duckCount: number;
  holding: boolean;
  fireCooldown: number;
  threat: GooseThreat;
}

function hudSnapshot(state: QuackstormState): QuackstormHud {
  return {
    bread: state.bread,
    duckCount: state.ducklings.length,
    holding: state.holding,
    fireCooldown: state.fireCooldown,
    threat: gooseThreat(state),
  };
}

export interface QuackstormControls {
  phase: Phase;
  stars: number;
  /** Engine step count when the level ended (win or loss); undefined until then. */
  clearSteps?: number;
  level: number;
  levelCount: number;
  narrator: string;
  choice: { label: string; op: GateOp }[];
  hud: QuackstormHud;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  choose: (index: 0 | 1) => void;
  replay: () => void;
  next: () => void;
}

export function useQuackstorm(): QuackstormControls {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<QuackstormState | null>(null);
  const aimRef = useRef(false); const lastHudStepRef = useRef(-Infinity);

  const [phase, setPhase] = useState<Phase>("choice");
  const [hud, setHud] = useState<QuackstormHud>(() => hudSnapshot(createLevel(1, 1235)));
  const [stars, setStars] = useState(0); const [level, setLevel] = useState(1);
  const [narrator, setNarrator] = useState(""); const [choice, setChoice] = useState<{ label: string; op: GateOp }[]>([]); const [clearSteps, setClearSteps] = useState<number | undefined>(undefined);

  const start = useCallback((lvl: number) => {
    const clamped = Math.min(Math.max(lvl, 1), levelCount);
    stateRef.current = createLevel(clamped, 1234 + clamped);
    setLevel(clamped);
    setPhase("choice");
    setStars(0); setClearSteps(undefined);
    setNarrator(stateRef.current.narrator);
    setChoice(stateRef.current.choice.map((c) => ({ label: c.label, op: c.op })));
    lastHudStepRef.current = stateRef.current.stepCount;
    setHud(hudSnapshot(stateRef.current));
  }, []);

  // The simulation: a fixed-step loop that advances the engine and paints the canvas.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const st = stateRef.current;
      const canvas = canvasRef.current;
      if (!st || !canvas) return;
      acc = Math.min(acc + (now - last), MAX_LAG_MS);
      last = now;
      while (acc >= STEP_MS && stateRef.current) {
        acc -= STEP_MS;
        if (stateRef.current.phase === "playing") stateRef.current = step(stateRef.current);
      }
      const cur = stateRef.current!;
      if (cur.phase !== phase || (cur.phase === "won" && cur.stars !== stars)) {
        setPhase(cur.phase);
        setStars(cur.stars);
        if (cur.phase === "won" || cur.phase === "lost") setClearSteps(cur.stepCount);
      }
      if (cur.stepCount - lastHudStepRef.current >= HUD_EVERY_STEPS) {
        lastHudStepRef.current = cur.stepCount;
        setHud(hudSnapshot(cur));
      }
      const ctx = canvas.getContext("2d");
      if (ctx) drawGame(ctx, canvas.width, canvas.height, cur, now);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, stars]);

  const worldX = useCallback((e: React.PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * 100;
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const st = stateRef.current;
      if (!st) return;
      (e.target as Element).setPointerCapture?.(e.pointerId);
      stateRef.current = setAim(st, worldX(e));
      stateRef.current = setHolding(stateRef.current, true);
      aimRef.current = true;
    },
    [worldX],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const st = stateRef.current;
      if (!st || !aimRef.current) return;
      stateRef.current = setAim(st, worldX(e));
    },
    [worldX],
  );

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const st = stateRef.current;
    aimRef.current = false;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    if (st) stateRef.current = setHolding(st, false);
  }, []);

  const choose = useCallback(
    (index: 0 | 1) => {
      const st = stateRef.current;
      if (st && st.phase === "choice") {
        stateRef.current = chooseGate(st, index);
        // Reflect "playing" in this commit so the overlay unmounts before swallowing a press.
        setPhase("playing");
        lastHudStepRef.current = stateRef.current.stepCount;
        setHud(hudSnapshot(stateRef.current));
      }
    },
    [],
  );

  const replay = useCallback(() => start(level), [start, level]);
  const next = useCallback(() => start(level + 1), [start, level]);

  // Seed the first level on mount.
  useEffect(() => {
    if (!stateRef.current) start(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally run once on mount; stateRef guards re-entry
  }, []);

  return { phase, stars, clearSteps, level, levelCount, narrator, choice, hud, canvasRef, onPointerDown, onPointerMove, onPointerUp, choose, replay, next };
}
