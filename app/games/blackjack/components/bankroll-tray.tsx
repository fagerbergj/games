"use client"
import Chip from "./chip"
import { CHIP_DENOMINATIONS, type ChipDenomination } from "../lib/chips"
import { formatMoney } from "../lib/money"

interface Props {
  /** Settled bankroll total — only changes at settlement, never at bet time. */
  bankroll: number;
  /** Funds reserved by a pending bet, live hands, and insurance this round. */
  committed?: number;
  /** Uncommitted wager still being staged in the betting controls. */
  staged?: number;
}

// One representative chip, not a decomposed stack -- a partial stack (e.g. two $100s
// beside "$451") reads as a chip count, and any count that isn't the true total is a lie.
function topDenomination(bankroll: number): ChipDenomination {
  return CHIP_DENOMINATIONS.find(d => bankroll >= d) ?? CHIP_DENOMINATIONS[CHIP_DENOMINATIONS.length - 1];
}

/** Reads as a chip tray (groove + one resting chip) rather than a bare number. */
export default function BankrollTray({ bankroll, committed = 0, staged = 0 }: Props) {
  const available = Math.max(0, bankroll - committed - staged);
  const reserved = committed > 0 ? { amount: committed, label: "bet" } : staged > 0 ? { amount: staged, label: "staged" } : null;

  return (
    <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-full pl-2 pr-4 py-1 shadow-inner">
      <Chip denomination={topDenomination(available)} size="sm" />
      <span data-testid="bankroll-amount" className="text-yellow-400 font-bold text-lg">{formatMoney(available)}</span>
      {reserved && (
        <span className="text-zinc-400 text-sm">· {formatMoney(reserved.amount)} {reserved.label}</span>
      )}
    </div>
  );
}