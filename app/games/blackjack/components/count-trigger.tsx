"use client"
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
 * Compact trigger for the card-count panel, rendered beside whichever controls
 * the seat is using — betting chips or the action buttons — instead of a fixed corner box.
 * Opening renders a fixed, viewport-centered dialog (the RulesPanel pattern) rather than
 * an anchored popover: the trigger sits near the bottom of the viewport, so any
 * below/above-anchored panel clips off-screen or covers the hand / BOOK SAYS tip.
 * The dialog is viewport-fixed (scrim included) so it stays fully inside the viewport
 * and dismisses on outside-click regardless of scroll position, and it never reflows
 * the felt underneath.
 */
export default function CountTrigger({ open, onToggle, onClose, ...count }: Props) {
  const { triggerRef, panelRef, requestClose } = usePopoverDismiss<HTMLButtonElement>(open, onClose)

  return (
    <>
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
        <>
          {/* Viewport-fixed (not felt-scoped like RulesPanel's scrim): the trigger is deep
              inside a seat panel, so only a viewport scrim guarantees outside-click
              dismissal wherever the page is scrolled. */}
          <div
            className="fixed inset-0 z-40 bg-black/50"
            onClick={requestClose}
            aria-hidden
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Card count"
              className="pointer-events-auto w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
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
          </div>
        </>
      )}
    </>
  )
}