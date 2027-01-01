"use client";

import { MAX_BREAD } from "@game-rules/quackstorm";
import type { QuackstormHud } from "../hooks/useQuackstorm";

/** The slim 44px arcade bar directly above the river: a visible `Bread`
 * label and bread meter (or a glowing BIG MAMA! pill when full), live flock
 * count, and a goose alert pill
 * that only shouts when a goose is closing or in danger. Zero prose — fire
 * readiness is shown by the cannon's charge arc on the canvas itself. Fed by
 * the hook's throttled snapshot, so it never re-renders at the 60fps step
 * rate — and deliberately not aria-live, since ~10Hz announcements would spam
 * assistive tech. */
export default function Hud({ hud }: { hud: QuackstormHud }) {
  const full = hud.bread >= MAX_BREAD;
  const threat = hud.threat;
  const eta =
    threat.stepsToCannon !== null ? `~${(threat.stepsToCannon / 60).toFixed(1)}s` : null;

  return (
    <section
      aria-label="Game status"
      className="flex h-11 w-full select-none items-center gap-2 overflow-hidden rounded-t-xl border border-zinc-700 border-b-0 bg-zinc-900 px-3"
    >
      {full ? (
        // Full replaces the meter (never overlays it), so the three slots
        // cannot collide even at 360px.
        <span className="shrink-0 animate-pulse rounded-full border border-amber-500 bg-amber-200 px-2 py-0.5 text-[11px] font-black tracking-wide text-amber-900">
          BIG MAMA!
        </span>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-wide text-zinc-400">Bread</span>
          <span className="sr-only">Bread {hud.bread} of {MAX_BREAD}</span>
          <div
            aria-hidden="true"
            className="h-2.5 min-w-11 flex-1 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800"
          >
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400"
              style={{ width: `${(hud.bread / MAX_BREAD) * 100}%` }}
            />
          </div>
        </div>
      )}
      <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[13px] font-extrabold tabular-nums text-white">
        ×{hud.duckCount}
      </span>
      {threat.status === "danger" ? (
        <span className="shrink-0 rounded-full border border-red-400 bg-red-100 px-2.5 py-1 text-[11px] font-extrabold text-red-900">
          GOOSE{eta ? ` · ${eta}` : ""}
        </span>
      ) : threat.status === "closing" ? (
        <span className="shrink-0 rounded-full border border-amber-400 bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
          GOOSE{eta ? ` · ${eta}` : ""}
        </span>
      ) : threat.status === "approaching" ? (
        <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-bold text-zinc-400">
          Goose incoming
        </span>
      ) : (
        <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-bold text-zinc-400">
          No geese
        </span>
      )}
    </section>
  );
}