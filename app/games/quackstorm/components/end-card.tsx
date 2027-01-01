"use client";

interface EndCardProps {
  won: boolean;
  stars: number;
  isLastLevel: boolean;
  /** Engine step count at the win/loss, for the clear time. Optional so the
   * card can render without it (e.g. in tests). */
  clearSteps?: number;
  onReplay: () => void;
  onNext: () => void;
}

function formatClearTime(clearSteps: number): string {
  const seconds = Math.round(clearSteps / 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Short end card: stars (star time = clear time, plus one fire-rate per goose
 * that crossed the kill line, minus one per goose an aimed shot dropped above
 * it, against the level's starTimes) and replay / next-level buttons.
 */
export default function EndCard({ won, stars, isLastLevel, clearSteps, onReplay, onNext }: EndCardProps) {
  return (
    <div className="absolute inset-0 rounded-b-xl bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center select-none">
      <h2
        className="text-3xl font-black"
        style={{
          color: won ? "#fbbf24" : "#f87171",
          textShadow: won ? "0 0 18px rgba(251,191,36,0.55)" : undefined,
        }}
      >
        {won ? "Keep Destroyed!" : "The Geese Got You"}
      </h2>
      {won && (
        <div className="text-3xl tracking-widest" aria-label={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                color: i < stars ? "#fbbf24" : "#3f3f46",
                textShadow: i < stars ? "0 0 14px rgba(251,191,36,0.8)" : undefined,
              }}
            >
              ★
            </span>
          ))}
        </div>
      )}
      <p className="text-zinc-300 text-sm leading-relaxed">
        {won ? (
          <>
            {clearSteps !== undefined && (
              <>
                <span className="font-semibold text-white">Cleared in {formatClearTime(clearSteps)}.</span>
                <br />
              </>
            )}
            Faster clears earn more stars. Popping geese early helps; letting one
            past the danger line costs star time.
          </>
        ) : (
          <>
            A goose reached the cannon.
            <br />
            Pop geese before they cross the danger line.
          </>
        )}
      </p>
      <div className="flex gap-3">
        <button
          onClick={onReplay}
          className="bg-zinc-700 hover:bg-zinc-600 text-white font-semibold px-5 py-2 rounded-lg"
        >
          Replay
        </button>
        {won && !isLastLevel && (
          <button
            onClick={onNext}
            className="bg-green-600 hover:bg-green-500 text-white font-semibold px-5 py-2 rounded-lg"
          >
            Next Level
          </button>
        )}
      </div>
    </div>
  );
}