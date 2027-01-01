import { FIRE_COOLDOWN, gooseThreat, LATE_GOOSE_Y, MAX_BREAD, opLabel, WORLD, type GateOp, type QuackstormState } from "@game-rules/quackstorm";

/** Lily-pad fill by operation: unrevealed mystery eggs stay violet; a revealed
 * subtractive gate is danger red so it never reads as a positive green gate. */
export function gateColor(op: GateOp | null, revealed: boolean): string {
  if (!revealed || !op) return "#7c3aed";
  switch (op.kind) {
    case "sub": return "#dc2626";
    case "div": return "#d97706";
    case "add":
    case "mul": return "#15803d";
  }
}

/**
 * Screen-space helpers: the 100x100 world maps to the whole canvas. Positions use
 * the canvas's own (3:5) stretch, but shape radii use a uniform `us` scale so
 * circles stay circles instead of tall ovals.
 */
function makeCtx(W: number, H: number) {
  return {
    W,
    H,
    sx: (x: number) => (x / 100) * W,
    sy: (y: number) => (y / 100) * H,
    ry: (h: number) => (h / 100) * H,
    us: W / 100,
  };
}

/** Water with lush banks, reeds, and drifting current streaks. `now` is a
 * millisecond clock (the hook's rAF timestamp) for the streak phase. */
function drawWater(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, now: number) {
  const water = ctx.createLinearGradient(0, 0, 0, c.H);
  water.addColorStop(0, "#0e7490");
  water.addColorStop(1, "#155e75");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, c.W, c.H);

  // Bank margins along the left/right edges, with reed strokes.
  ctx.fillStyle = "#14532d";
  ctx.fillRect(0, 0, c.us * 4, c.H);
  ctx.fillRect(c.W - c.us * 4, 0, c.us * 4, c.H);
  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = Math.max(1, c.us * 0.3);
  for (let i = 0; i < 7; i++) {
    const ry = c.sy(12 + i * 13);
    ctx.beginPath();
    ctx.moveTo(c.us * 2, ry);
    ctx.quadraticCurveTo(c.us * 1.2, ry - c.us * 3, c.us * 2.4, ry - c.us * 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.W - c.us * 2, ry + c.us * 2);
    ctx.quadraticCurveTo(c.W - c.us * 1.2, ry - c.us, c.W - c.us * 2.4, ry - c.us * 4);
    ctx.stroke();
  }

  // Current streaks drifting downstream.
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = Math.max(1, c.us * 0.25);
  for (let i = 0; i < 9; i++) {
    const yy = (now / 28 + i * 97) % c.H;
    ctx.beginPath();
    ctx.moveTo(c.us * 10 + i * c.us * 9, yy);
    ctx.lineTo(c.us * 22 + i * c.us * 9, yy);
    ctx.stroke();
  }
}

/** The loss zone: from the kill line (LATE_GOOSE_Y) to the cannon. Drawn under
 * the entities so a goose inside it is visibly inside danger, not just deep.
 * The line pulses gently while a goose is inside the band. */
function drawDangerBand(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState, now: number) {
  const danger = state.geese.some((g) => g.y >= LATE_GOOSE_Y);
  const pulse = danger ? 0.55 + 0.45 * Math.sin(now / 160) : 1;
  ctx.fillStyle = `rgba(248,113,113,${0.1 + 0.08 * pulse})`;
  ctx.fillRect(0, c.sy(LATE_GOOSE_Y), c.W, c.sy(WORLD.cannonY) - c.sy(LATE_GOOSE_Y));
  ctx.strokeStyle = `rgba(248,113,113,${pulse})`;
  ctx.lineWidth = Math.max(1, c.us * 0.4) * (danger ? 1.25 : 1);
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, c.sy(LATE_GOOSE_Y));
  ctx.lineTo(c.W, c.sy(LATE_GOOSE_Y));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#fecaca";
  ctx.font = `bold ${Math.round(c.H * 0.022)}px system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("DANGER", c.W * 0.04, c.sy(LATE_GOOSE_Y) + c.ry(1.8));
}

function drawKeep(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>) {
  // Stone fortress strip with battlement teeth.
  ctx.fillStyle = "#475569";
  ctx.fillRect(0, 0, c.W, c.H * 0.11);
  ctx.fillStyle = "#334155";
  const teeth = 12;
  for (let i = 0; i < teeth; i++) ctx.fillRect((i / teeth) * c.W, 0, c.W / teeth - 4, c.H * 0.035);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, c.H * 0.11 - 2, c.W, 2);
}

/** The Keep's hit points as a tall integrated pill, drawn after the gates so a
 * drifting gate can't cover them. The number sits inside the bar, with its
 * cap height comfortably smaller than the bar height. */
function drawKeepHp(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  const hpX = c.W * 0.3;
  const hpW = c.W * 0.4;
  const hpY = c.H * 0.045;
  const hpH = c.H * 0.05;
  const frac = state.keepMaxHp > 0 ? Math.min(1, Math.max(0, state.keepHp / state.keepMaxHp)) : 0;
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(hpX, hpY, hpW, hpH, hpH / 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(hpX, hpY, hpW, hpH, hpH / 2);
  ctx.clip();
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(hpX, hpY, hpW * frac, hpH);
  ctx.restore();
  ctx.strokeStyle = "rgba(253,230,138,0.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(hpX, hpY, hpW, hpH, hpH / 2);
  ctx.stroke();
  ctx.fillStyle = "#fefce8";
  ctx.font = `800 ${Math.round(hpH * 0.55)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.max(0, state.keepHp)), hpX + hpW / 2, hpY + hpH / 2 + 1);
}

function drawGates(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  for (const gate of state.gates) {
    const w = gate.span * 2;
    const rx = c.us * (w / 2);
    const ry = c.us * 5;
    // One notched path: the ellipse arc stops short on the east side and
    // closes through the centre, so the notch is a real cutout and the river
    // shows through — no wedge painted over the pad edge.
    const padPath = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, rx, ry, 0, 0.45, Math.PI * 2 - 0.45);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(c.sx(gate.x), c.sy(gate.y));
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(2, ry * 0.18, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    padPath();
    ctx.fillStyle = gateColor(gate.op, gate.revealed);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Gloss clipped to the notched pad, so the highlight can never spill out.
    ctx.save();
    padPath();
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(-rx * 0.2, -ry * 0.3, rx * 0.24, ry * 0.24, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Label
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(c.H * 0.032)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opLabel(gate.op), -rx * 0.08, 0);
    ctx.restore();
  }
}

function drawDucklings(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  for (const d of state.ducklings) {
    const angry = !d.big && d.dmg > 1;
    const r = c.us * (d.big ? 5 : 2.2);
    const px = c.sx(d.x);
    const py = c.sy(d.y);
    ctx.save();
    ctx.translate(px, py);
    // Wake ripple.
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(1, c.us * 0.25);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.55, r * 1.35, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    const body = d.big ? "#fbbf24" : angry ? "#ef4444" : "#fde047";
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.stroke();
    // Wing.
    ctx.fillStyle = "rgba(0,0,0,0.13)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 0.1, r * 0.55, r * 0.32, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Head + beak (facing upstream) + eye.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(r * 0.45, -r * 0.85, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.95);
    ctx.lineTo(r * 1.25, -r * 0.8);
    ctx.lineTo(r * 0.45, -r * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(r * 0.62, -r * 0.95, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    if (angry) {
      // The red duckling is an angry survivor of the subtractive opener: it will
      // hurt the Keep and it will cost a goose to stop it. The cue is what the
      // engine's dmg/popsLeft say, drawn for the player.
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = Math.max(1, c.us * 0.22);
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 1.25);
      ctx.lineTo(r * 0.7, -r * 1.15);
      ctx.stroke();
    }
    if (d.big) {
      // Big Mama: larger and golden, wearing a crown.
      ctx.fillStyle = "#eab308";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 1.28);
      ctx.lineTo(r * 0.15, -r * 1.62);
      ctx.lineTo(r * 0.42, -r * 1.38);
      ctx.lineTo(r * 0.62, -r * 1.62);
      ctx.lineTo(r * 0.68, -r * 1.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGeese(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState, now: number) {
  const threat = gooseThreat(state);
  const nearestId = threat.nearestY === null
    ? null
    : state.geese.reduce((deepest, g) => (g.y > deepest.y ? g : deepest)).id;
  for (const g of state.geese) {
    // Staggered wave members spawn above the Keep (y < 0): clamp them just
    // below the Keep strip so the wave is visibly incoming instead of
    // appearing from off-canvas. The HUD ETA still counts their true y.
    const displayY = g.y < 0 ? 13 : g.y;
    const danger = g.y >= LATE_GOOSE_Y;
    const closing = g.y >= 40;
    const s = c.us * 3;
    const x = c.sx(g.x);
    const y = c.sy(displayY);
    if (closing) {
      ctx.beginPath();
      ctx.arc(x, y, s * 1.7, 0, Math.PI * 2);
      ctx.strokeStyle = danger ? "#ef4444" : "#f59e0b";
      ctx.lineWidth = Math.max(1.5, c.us * 0.45);
      ctx.stroke();
    }
    const flap = Math.sin(now / 130 + g.id * 1.7) * c.us * 1.1;
    ctx.save();
    ctx.translate(x, y);
    // Outstretched flapping wings.
    ctx.fillStyle = "#e5e7eb";
    ctx.strokeStyle = "#6b7280";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-s * 1.15, -s * 0.55, s * 1.15, s * 0.42, -0.45 + flap / (s * 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(s * 1.15, -s * 0.55, s * 1.15, s * 0.42, 0.45 - flap / (s * 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Body, dark neck, and orange beak.
    ctx.fillStyle = danger ? "#fca5a5" : "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = Math.max(2, s * 0.28);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45);
    ctx.quadraticCurveTo(s * 0.15, -s * 1.15, s * 0.55, -s * 1.25);
    ctx.stroke();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(s * 0.55, -s * 1.25);
    ctx.lineTo(s * 1.05, -s * 1.12);
    ctx.lineTo(s * 0.55, -s * 1.0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (g.id === nearestId && threat.distanceToCannon !== null && threat.stepsToCannon !== null) {
      const label = `${Math.round(threat.distanceToCannon)} to cannon · ~${(threat.stepsToCannon / 60).toFixed(1)}s`;
      ctx.font = `bold ${Math.round(c.H * 0.022)}px system-ui, sans-serif`;
      const textWidth = ctx.measureText(label).width;
      const tagX = Math.min(x + s + 6, c.W - textWidth - 12);
      ctx.fillStyle = danger ? "#991b1b" : "#111827";
      ctx.fillRect(tagX, y - c.ry(1.4), textWidth + 12, c.ry(2.8));
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, tagX + 6, y);
    }
  }
}

function drawCannon(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  const y = WORLD.cannonY;
  const cx = c.sx(state.cannonX);
  const cy = c.sy(y);
  ctx.fillStyle = "#7c2d12";
  ctx.fillRect(0, c.sy(97), c.W, c.H - c.sy(97));
  // Aim line.
  ctx.strokeStyle = "rgba(253,224,71,0.35)";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, c.sy(WORLD.keepY));
  ctx.stroke();
  ctx.setLineDash([]);
  // Golden glow when a Big Mama is primed.
  if (state.bread >= MAX_BREAD) {
    const glow = ctx.createRadialGradient(cx, cy - c.us * 3, 2, cx, cy - c.us * 3, c.us * 6);
    glow.addColorStop(0, "rgba(251,191,36,0.35)");
    glow.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy - c.us * 3, c.us * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Base platform + wheels.
  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.moveTo(cx - c.us * 5.5, cy + c.us * 1.6);
  ctx.lineTo(cx + c.us * 5.5, cy + c.us * 1.6);
  ctx.lineTo(cx + c.us * 4.2, cy + c.us * 0.4);
  ctx.lineTo(cx - c.us * 4.2, cy + c.us * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const dx of [-c.us * 4.4, c.us * 4.4]) {
    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.arc(cx + dx, cy + c.us * 2.1, c.us * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.arc(cx + dx, cy + c.us * 2.1, c.us * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tapered barrel pointing upstream, with a muzzle ring.
  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.moveTo(cx - c.us * 1.7, cy + c.us * 0.5);
  ctx.lineTo(cx - c.us * 1.25, cy - c.us * 6.2);
  ctx.lineTo(cx + c.us * 1.25, cy - c.us * 6.2);
  ctx.lineTo(cx + c.us * 1.7, cy + c.us * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#78350f";
  ctx.stroke();
  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.ellipse(cx, cy - c.us * 6.2, c.us * 1.5, c.us * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#451a03";
  ctx.beginPath();
  ctx.ellipse(cx, cy - c.us * 6.2, c.us * 0.75, c.us * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cooldown / charge arc around the muzzle: empty just after a shot,
  // full when the next shot is ready.
  const frac = state.fireCooldown > 0 ? 1 - state.fireCooldown / FIRE_COOLDOWN : 1;
  ctx.beginPath();
  ctx.arc(cx, cy - c.us * 6.2, c.us * 3.1, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.strokeStyle = state.bread >= MAX_BREAD ? "#fbbf24" : "rgba(251,191,36,0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** Draw one engine state onto the canvas. `now` is the hook's rAF timestamp;
 * when omitted (tests), animation phases derive from the step count. */
export function drawGame(ctx: CanvasRenderingContext2D, W: number, H: number, state: QuackstormState, now?: number) {
  const c = makeCtx(W, H);
  const t = now ?? state.stepCount * (1000 / 60);

  drawWater(ctx, c, t);
  drawDangerBand(ctx, c, state, t);
  drawKeep(ctx, c);
  drawGates(ctx, c, state);
  drawKeepHp(ctx, c, state);
  drawDucklings(ctx, c, state);
  drawGeese(ctx, c, state, t);
  drawCannon(ctx, c, state);
}