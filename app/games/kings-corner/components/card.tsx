"use client";

import { getCardSymbol, getSuitSymbol } from "../lib/deck";
import { Card } from "../lib/types";

export default function CardComponent({
  card,
  onClick,
  className = "",
}: {
  card: Card;
  onClick?: () => void;
  className?: string;
}) {
  const rank = getCardSymbol(card.rank);
  const suit = getSuitSymbol(card.suit);

  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const textColor = isRed ? "text-red-600" : "text-zinc-900";

  return (
    <div
      onClick={onClick}
      className={`
        relative w-20 h-28 bg-white border border-zinc-200 rounded-lg shadow-md
        cursor-pointer transition-all duration-200 hover:scale-105 select-none
        ${className}
      `}
    >
      <div className="absolute top-1 left-1 flex flex-col items-center">
        <span className={`text-xs font-bold ${textColor}`}>
          {rank}
        </span>
        <span className={`text-xs ${textColor}`}>
          {suit}
        </span>
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={`text-2xl ${textColor}`}>
          {suit}
        </span>
      </div>
      <div className="absolute bottom-1 right-1 flex flex-col items-center rotate-180">
        <span className={`text-xs font-bold ${textColor}`}>
          {rank}
        </span>
        <span className={`text-xs ${textColor}`}>
          {suit}
        </span>
      </div>
    </div>
  );
}
