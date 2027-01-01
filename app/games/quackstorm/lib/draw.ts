import { gooseThreat, LATE_GOOSE_Y, opLabel, WORLD, type GateOp, type QuackstormState } from "@game-rules/quackstorm";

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

function ellipse(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, x: number, y: number, rw: number, rh: number) {
  ctx.beginPath();
  ctx.ellipse(c.sx(x), c.sy(y), c.us * rw, c.us * rh, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawKeep(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>) {
  const barH = 7;
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(0, 0, c.W, c.sy(barH));
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, c.sy(barH) - 2, c.W, 2);
  // the Keep itself: a battlement strip
  ctx.fillStyle = "#374151";
  ctx.fillRect(0, c.sy(barH), c.W, c.sy(4));
  ctx.fillStyle = "#111827";
  const teeth = 12;
  for (let i = 0; i < teeth; i++) ctx.fillRect((i / teeth) * c.W, c.sy(barH), c.W / teeth - 4, c.sy(2));
}

/** The Keep's hit points, drawn after the gates so a drifting gate can't cover them. */
function drawKeepHp(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  ctx.fillStyle = "#fde68a";
  ctx.font = `bold ${Math.round(c.H * 0.05)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`🏰 ${Math.max(0, state.keepHp)}`, c.W / 2, c.sy(16));
}

function drawGates(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  for (const gate of state.gates) {
    const w = gate.span * 2;
    // lily pad
    ctx.fillStyle = gateColor(gate.op, gate.revealed);
    ellipse(ctx, c, gate.x, gate.y, w / 2, 5);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ellipse(ctx, c, gate.x, gate.y, w / 2 - 2, 4);
    // label
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(c.H * 0.032)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opLabel(gate.op), c.sx(gate.x), c.sy(gate.y));
  }
}

function drawDucklings(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
  for (const d of state.ducklings) {
    const angry = !d.big && d.dmg > 1;
    const r = d.big ? 6 : 2.2;
    ctx.fillStyle = d.big ? "#fbbf24" : angry ? "#f87171" : "#fde047";
    ellipse(ctx, c, d.x, d.y, r, r);
    if (d.big) {
      ctx.fillStyle = "#b45309";
      ctx.font = `bold ${Math.round(c.H * 0.04)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("🦆", c.sx(d.x), c.sy(d.y - 8));
    } else if (angry) {
      // The red duckling is an angry survivor of the subtractive opener: it will
      // hurt the Keep and it will cost a goose to stop it. The cue is what the
      // engine's dmg/popsLeft say, drawn for the player.
      ctx.font = `${Math.round(c.H * 0.028)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("💢", c.sx(d.x), c.sy(d.y - 5));
    }
  }
}

/** The loss zone: from the kill line (LATE_GOOSE_Y) to the cannon. Drawn under
 * the entities so a goose inside it is visibly inside danger, not just deep. */
function drawDangerBand(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>) {
  ctx.fillStyle = "rgba(248,113,113,0.16)";
  ctx.fillRect(0, c.sy(LATE_GOOSE_Y), c.W, c.sy(WORLD.cannonY) - c.sy(LATE_GOOSE_Y));
  ctx.strokeStyle = "#f87171";
  ctx.lineWidth = Math.max(1, c.us * 0.4);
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

function drawGeese(ctx: CanvasRenderingContext2D, c: ReturnType<typeof makeCtx>, state: QuackstormState) {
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
    ctx.beginPath();
    ctx.moveTo(x, y + s);
    ctx.lineTo(x - s, y - s);
    ctx.lineTo(x + s, y - s);
    ctx.closePath();
    ctx.fillStyle = danger ? "#fca5a5" : "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = Math.max(1, c.us * 0.35);
    ctx.stroke();
    if (closing) {
      ctx.beginPath();
      ctx.arc(x, y, s * 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = danger ? "#ef4444" : "#f59e0b";
      ctx.lineWidth = Math.max(1.5, c.us * 0.45);
      ctx.stroke();
    }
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
  ctx.fillStyle = "#7c2d12";
  ctx.fillRect(0, c.sy(97), c.W, c.H - c.sy(97));
  ctx.font = `${Math.round(c.H * 0.045)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🥖", c.sx(state.cannonX), c.sy(y - 4));
  // aim line
  ctx.strokeStyle = "rgba(253,224,71,0.35)";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(c.sx(state.cannonX), c.sy(y));
  ctx.lineTo(c.sx(state.cannonX), c.sy(WORLD.keepY));
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Draw one engine state onto the canvas. */
export function drawGame(ctx: CanvasRenderingContext2D, W: number, H: number, state: QuackstormState) {
  const c = makeCtx(W, H);
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, "#0c4a6e");
  water.addColorStop(1, "#155e75");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  drawDangerBand(ctx, c);
  drawKeep(ctx, c);
  drawGates(ctx, c, state);
  drawKeepHp(ctx, c, state);
  drawDucklings(ctx, c, state);
  drawGeese(ctx, c, state);
  drawCannon(ctx, c, state);
}
