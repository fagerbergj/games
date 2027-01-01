"use client"
import { useCallback, useLayoutEffect, useState } from "react"
import { usePopoverDismiss } from "../hooks/usePopoverDismiss"
import CountPanel from "./count-panel"
import type { Card } from "@game-rules/blackjack"

interface Props {
  runningCount: number
  trueCountValue: number
  decksLeft: number
  lastCountedCard?: { card: Card; delta: number }
  visible: boolean
  onToggleVisible: () => void
  justReshuffled: boolean
  open: boolean
  onToggle: () => void
  onClose: () => void
}

/**
 * Viewport x-coordinate for the popover's left edge: right-aligned to the
 * trigger, but clamped inside the viewport. A wrapped control row can leave
 * the trigger near the centre of a 390px screen, where a blind `right-0`
 * panel (288px wide) would start off-viewport.
 */
export function clampPopoverLeft(triggerRight: number, panelWidth: number, viewportWidth: number, margin = 8): number {
  return Math.max(margin, Math.min(triggerRight - panelWidth, viewportWidth - panelWidth - margin));
}

/**
 * Compact trigger for the card-count panel, anchored right beside whichever controls
 * the seat is using — betting chips or the action buttons — instead of a fixed corner box.
 * Opens below the trigger as an absolutely-positioned overlay so it never reflows the
 * felt underneath or covers the bet prompt / hand above it. Its horizontal position is
 * measured on open (and on resize) and clamped into the viewport, since the trigger's
 * row wraps and its x-position is not predictable from classes alone.
 */
export default function CountTrigger({ open, onToggle, onClose, ...count }: Props) {
  const { triggerRef, panelRef, requestClose } = usePopoverDismiss<HTMLButtonElement>(open, onClose)
  const [panelLeft, setPanelLeft] = useState<number | null>(null)

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const triggerRect = trigger.getBoundingClientRect();
    const panelWidth = panel.offsetWidth || Math.min(288, window.innerWidth * 0.85);
    setPanelLeft(Math.round(clampPopoverLeft(triggerRect.right, panelWidth, window.innerWidth) - triggerRect.left));
  }, [triggerRef, panelRef]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [open, updatePosition]);

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Card count"
        className="h-11 px-4 flex items-center text-sm bg-black/30 hover:bg-black/40 border border-white/10 rounded-full text-zinc-300 font-semibold"
      >
        Count
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute z-30 top-full mt-2 w-72 max-w-[85vw]"
          style={{ left: panelLeft ?? 0 }}
        >
          <CountPanel
            runningCount={count.runningCount}
            trueCountValue={count.trueCountValue}
            decksLeft={count.decksLeft}
            lastCountedCard={count.lastCountedCard}
            visible={count.visible}
            onToggle={count.onToggleVisible}
            onClose={requestClose}
            justReshuffled={count.justReshuffled}
          />
        </div>
      )}
    </div>
  )
}