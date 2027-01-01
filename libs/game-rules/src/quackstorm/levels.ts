import type { GateOp } from "./types";

export interface GateSpec {
  x: number;
  y: number;
  span: number;
  drift: number;
  /** null = a mystery egg (`?`). */
  op: GateOp | null;
}

export interface LevelConfig {
  id: number;
  keepHp: number;
  narrator: string;
  /** The two fake-ad gates the player picks between at the opener. */
  choice: { label: string; op: GateOp }[];
  /**
   * Star-time thresholds, in fixed steps: three stars for star time ≤ three,
   * two for ≤ two, one for winning at all. Star time is clear time plus one
   * fire-rate per goose that reached the kill line, minus one per goose a
   * player-aimed shot dropped above it (LATE_GOOSE_PENALTY / EARLY_POP_BONUS)
   * — time adjusted for how the geese were met is what play buys.
   */
  starTimes: { three: number; two: number };
  /** Where the chosen gate lands: the first gate a duckling meets (near the cannon). */
  firstGate: Omit<GateSpec, "op">;
  /** The rest of the river, above the first gate. */
  upperGates: GateSpec[];
  goose: {
    waveSize: number;
    waveInterval: number;
    maxWaves: number;
    /**
     * Step at which the first wave spawns. Defaults to `waveInterval`; a longer
     * value lets a new player watch the gates work before a goose decides for them.
     */
    firstWaveAt?: number;
    /**
     * Where the geese in a wave march from (x range). Defaults to the full river;
     * L1 narrows it to the 46–54 central lane, within a still centre aim's reach,
     * L2 widens it to 44–56 so a still aim starts missing the edge geese, and it
     * widens further as the levels get hard.
     */
    x0?: number;
    x1?: number;
    /**
     * Vertical spacing between geese in one wave, in world units. Defaults to
     * GOOSE_STAGGER; later levels widen it so a drag-aiming player can pop every
     * member of a multi-goose wave.
     */
    stagger?: number;
    /**
     * Endless phase: once the level has spawned `from` waves (default
     * `maxWaves`), waves keep coming at the same interval and grow by one goose
     * every `every` waves, instead of the level stopping at `maxWaves`. A player
     * who dawdles long enough eventually fights a river of geese; a player who
     * aims the gates kills the Keep long before the growth starts.
     */
    endless?: { from?: number; every: number };
  };
}

const mul = (value: number): GateOp => ({ kind: "mul", value });
const sub = (value: number): GateOp => ({ kind: "sub", value });
const div = (value: number): GateOp => ({ kind: "div", value });

/**
 * Level progression and tuning invariants (verified by the bot suite in `quackstorm.test.ts`):
 * - Openers stay small (×3–×4 vs −3–−6); subtractive survivors keep − clears within 1.5× of ×.
 * - First gate is static on L1 and narrows/drifts on L2–L5; first waves are delayed (L1 600, L3 360, L2 240 steps) so a player can build a duck stream before the first goose arrives.
 * - Goose lanes widen L1 (46–54, reachable from center) → L2 (44–56) → L3–L5; multi-goose waves stagger.
 * - L1–L2 end after `maxWaves`; L3–L5 run endless growing waves so ignoring gates loses to the flood.
 * - Tolls re-arm on `TOLL_REARM_STEPS`, mystery eggs omit tolls, and stars score kill-line / early-pop time.
 */
export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    keepHp: 100,
    narrator: "One shot to riches, or a very sad pond. Choose, hero.",
    choice: [
      { label: "×3", op: mul(3) },
      { label: "−3", op: sub(3) },
    ],
    starTimes: { three: 626, two: 896 },
    firstGate: { x: 50, y: 78, span: 11, drift: 0 },
    upperGates: [
      { x: 40, y: 55, span: 16, drift: 0.12, op: null },
      { x: 60, y: 32, span: 16, drift: -0.12, op: mul(2) },
    ],
    goose: { waveSize: 1, waveInterval: 240, maxWaves: 14, firstWaveAt: 600, x0: 46, x1: 54 },
  },
  {
    id: 2,
    keepHp: 180,
    narrator: "The geese heard about the bread. They brought friends.",
    choice: [
      { label: "×4", op: mul(4) },
      { label: "−3", op: sub(3) },
    ],
    starTimes: { three: 1003, two: 1211 }, // Gates bounce at their half-width, so clears are faster and the − stream is more competitive than the old off-canvas drift allowed
    firstGate: { x: 50, y: 78, span: 11, drift: 0.15 },
    upperGates: [
      { x: 35, y: 58, span: 15, drift: 0.14, op: mul(2) },
      { x: 65, y: 44, span: 15, drift: -0.14, op: mul(2) },
      { x: 45, y: 26, span: 15, drift: 0.14, op: div(2) },
    ],
    // firstWaveAt 240 (vs the 140-step interval) gives a first goose a fair
    // lead-in to read the widened lane and build a duck stream; the steady
    // 140-step interval is unchanged. Lane just wider than L1's 46–54: a player who never moves the aim
    // (x = 50) starts missing the edge geese, so level two is the first level
    // that needs some aiming — holding at the centre can win, but is no
    // longer guaranteed (measured 13/20 with × and 3/20 with −; the adjacent
    // levels keep the passive ramp free of 20→0 cliffs). Upper gates are ×
    // and ÷ only: ratio gates scale both opener streams the same, so the −
    // pick stays a small constant cost instead of a toll stack.
    goose: { waveSize: 1, waveInterval: 140, maxWaves: 18, firstWaveAt: 240, x0: 44, x1: 56 },
  },
  {
    id: 3,
    keepHp: 320,
    narrator: "Somewhere a goose is already filing a complaint.",
    choice: [
      { label: "×4", op: mul(4) },
      { label: "−4", op: sub(4) },
    ],
    starTimes: { three: 1121, two: 1646 },
    firstGate: { x: 50, y: 78, span: 10.5, drift: 0.16 },
    upperGates: [
      { x: 30, y: 62, span: 15, drift: 0.16, op: mul(2) },
      { x: 70, y: 50, span: 15, drift: -0.16, op: null },
      { x: 45, y: 38, span: 15, drift: 0.16, op: div(2) },
      { x: 55, y: 24, span: 15, drift: -0.16, op: mul(2) },
    ],
    // firstWaveAt 360 (vs the 120-step interval): at 120 the first goose
    // arrived before a player could read its 40–60 lane and build a stream
    // through the opener. The steady 120-step interval is unchanged.
    // Endless from the first missed wave (wave 24): every 3rd wave after that
    // brings one more goose. The gate-aiming bots kill the Keep around waves
    // 10–21 and never see the growth; a player who ignores the gates long
    // enough does — the late waves overlap into a stream the lone cannon
    // cannot pop fast enough.
    goose: { waveSize: 1, waveInterval: 120, maxWaves: 24, firstWaveAt: 360, x0: 40, x1: 60, endless: { every: 3 } },
  },
  {
    id: 4,
    keepHp: 380,
    narrator: "Double the gates, double the regret. You're doing fine.",
    choice: [
      { label: "×4", op: mul(4) },
      { label: "−4", op: sub(4) },
    ],
    starTimes: { three: 1196, two: 2184 },
    firstGate: { x: 50, y: 78, span: 10, drift: 0.17 },
    upperGates: [
      { x: 30, y: 64, span: 14, drift: 0.18, op: mul(2) },
      { x: 55, y: 50, span: 14, drift: -0.18, op: null },
      { x: 70, y: 36, span: 14, drift: 0.18, op: div(2) },
      { x: 45, y: 22, span: 14, drift: -0.18, op: mul(2) },
    ],
    goose: { waveSize: 2, waveInterval: 160, maxWaves: 24, x0: 30, x1: 70, stagger: 36, endless: { every: 3 } },
  },
  {
    id: 5,
    keepHp: 460,
    narrator: "Final gate. The Big Mama is listening. Make it count.",
    choice: [
      { label: "×3", op: mul(3) },
      { label: "−6", op: sub(6) },
    ],
    starTimes: { three: 6041, two: 7525 },
    firstGate: { x: 50, y: 78, span: 9, drift: 0.18 },
    // One −10 toll above the opener (the −6 survivor's anger carries the stream
    // through it), and no mystery egg: the final level's tolls are knowable.
    upperGates: [
      { x: 30, y: 66, span: 14, drift: 0.28, op: sub(10) },
      { x: 70, y: 58, span: 14, drift: -0.28, op: div(2) },
      { x: 40, y: 48, span: 14, drift: 0.28, op: mul(2) },
      { x: 60, y: 38, span: 14, drift: -0.28, op: mul(2) },
      { x: 50, y: 28, span: 14, drift: 0.28, op: div(2) },
      { x: 45, y: 24, span: 14, drift: -0.28, op: div(2) },
    ],
    // Endless growth starts later (wave 46) and slower (+1 every 8 waves): the
    // final level is long (the − opener runs past wave 90), so the growth has to
    // catch only the dawdlers, not the gate-aiming bots (which win by ~wave 28).
    goose: { waveSize: 2, waveInterval: 220, maxWaves: 25, x0: 26, x1: 74, stagger: 42, endless: { from: 46, every: 8 } },
  },
];

export const levelCount = LEVELS.length;

export function levelConfig(id: number): LevelConfig | undefined {
  return LEVELS.find((l) => l.id === id);
}
