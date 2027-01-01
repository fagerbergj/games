"use client";

import { MAX_BREAD } from "@game-rules/quackstorm";
import type { QuackstormHud } from "../hooks/useQuackstorm";

/** The in-the-fold status strip above the river: bread, live duck count, goose
 * threat, and hold-fire state. Fed by the hook's throttled snapshot, so it
 * never re-renders at the 60fps step rate — and deliberately not aria-live,
 * since ~10Hz announcements would spam assistive tech. */
export default function Hud({ hud }: { hud: QuackstormHud }) {
  const full = hud.bread >= MAX_BREAD;
  const dotClass =
    hud.threat.status === "danger"
      ? "bg-red-400"
      : hud.threat.status === "closing"
        ? "bg-amber-400"
        : "bg-green-400";
  const threatText =
    hud.threat.status === "none"
      ? hud.threat.nextWaveInSteps !== null
        ? `No geese on the river — next wave in ~${(hud.threat.nextWaveInSteps / 60).toFixed(1)}s`
        : "No geese on the river"
      : `Nearest goose: ${Math.round(hud.threat.distanceToCannon ?? 0)} to the cannon · about ${((hud.threat.stepsToCannon ?? 0) / 60).toFixed(1)}s`;
  const fireText =
    hud.fireCooldown > 0
      ? `${hud.holding ? "Firing…" : "Hold to fire"} — next shot in ${(hud.fireCooldown / 60).toFixed(1)}s`
      : hud.holding
        ? "Firing… ready"
        : "Hold to fire — ready";

  return (
    <section aria-label="Game status" className="w-full max-w-[440px] bg-zinc-900 rounded-xl p-4 text-sm text-zinc-300 mb-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-zinc-500">Bread</div>
          <div className="font-bold text-white tabular-nums">
            {hud.bread} / {MAX_BREAD}
          </div>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden mt-1">
            <div
              className={`h-full ${full ? "bg-orange-500" : "bg-amber-400"}`}
              style={{ width: `${(hud.bread / MAX_BREAD) * 100}%` }}
            />
          </div>
          <div className="text-xs text-zinc-500 mt-1">
            {full ? "Full — next shot is a Big Mama." : "× gates add bread. Full = next shot is a Big Mama."}
          </div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-zinc-500">Ducks on river</div>
          <div className="font-bold text-white tabular-nums">×{hud.duckCount}</div>
          <div className="text-xs text-zinc-500 mt-1">Live ducklings, not ammo. Holding fires every 0.5s.</div>
        </div>
      </div>
      <div className="flex items-start gap-2 mt-3">
        <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
        <span>{threatText}</span>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-zinc-800 pt-3 mt-3 tabular-nums">
        <span>{fireText}</span>
        <span>Next: {full ? "Big Mama" : "Duckling"}</span>
      </div>
    </section>
  );
}