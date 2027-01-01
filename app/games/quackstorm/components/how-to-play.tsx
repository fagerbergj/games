"use client";

import { useState } from "react";
import { usePopoverDismiss } from "../hooks/usePopoverDismiss";

/** The `?` header button and its short, jargon-free rules popover. Dismissed
 * by Escape, the `×` button, or an outside click (see usePopoverDismiss).
 * The panel is a sibling of the button, anchored `right-0` to the header's
 * inner container (which is `relative`), not to the button itself: the
 * `Restart` button follows `?`, so anchoring to the button would push a
 * 320px panel past the left edge of a 390px viewport. */
export default function HowToPlay() {
  const [open, setOpen] = useState(false);
  const { triggerRef, panelRef, requestClose } = usePopoverDismiss<HTMLButtonElement>(open, () => setOpen(false));

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="How to play"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className="h-9 w-9 shrink-0 rounded-full border border-zinc-700 bg-zinc-800 text-base font-bold text-white hover:bg-zinc-700"
      >
        ?
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="How to play"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-[min(320px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-4 text-sm text-zinc-300 shadow-xl"
        >
          <button
            type="button"
            aria-label="Close help"
            onClick={requestClose}
            className="absolute right-2 top-1.5 text-xl leading-none text-zinc-500 hover:text-white"
          >
            ×
          </button>
          <h2 className="mb-2 text-base font-bold text-white">How to play</h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Drag to aim, hold to fire a duckling every 0.5s.</li>
            <li>Send ducklings through lily-pad gates to grow your flock.</li>
            <li>Pop geese before they reach the danger line.</li>
            <li>Fill the bread meter for a Big Mama.</li>
          </ul>
        </div>
      )}
    </>
  );
}
