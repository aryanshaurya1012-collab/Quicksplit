import React from "react";
import { Users, Info } from "lucide-react";
import { CURRENCIES } from "../constants/index.js";
import { formatCurrency } from "../utils/currency.js";

/**
 * Shared payer selection & upfront payment editor bound to App's single source of truth.
 */
export default function PayerAllocationControls({
  friends,
  payerMode,
  setPayerMode,
  singlePayerId,
  setSinglePayerId,
  onUpdatePaidAmount,
  totalCheck,
  currency,
  playTick,
  compact = false
}) {
  const currencySymbol = CURRENCIES[currency]?.symbol || currency;
  const effectiveSinglePayerId = friends.some((f) => f.id === singlePayerId)
    ? singlePayerId
    : friends[0]?.id || "";

  const totalPaidSum = friends.reduce(
    (sum, f) => sum + (payerMode === "single" ? (f.id === effectiveSinglePayerId ? totalCheck : 0) : Number(f.paidAmount) || 0),
    0
  );
  const isPaidSumMatching = Math.abs(totalPaidSum - totalCheck) < 0.05;

  return (
    <div>
      {/* Mode Switcher Tabs */}
      <div className="flex p-1 rounded-lg bg-[#ede7dc] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] text-xs font-mono font-bold">
        <button
          type="button"
          onClick={() => {
            playTick?.();
            setPayerMode("single");
          }}
          className={`flex-1 px-3 py-1.5 rounded-md cursor-pointer transition-all ${
            payerMode === "single"
              ? "bg-[#ffffff] dark:bg-[#1e2129] text-[#e05332] dark:text-[#f97316] shadow-hard-sm"
              : "text-[#756f68] hover:text-[#1c1917] dark:hover:text-white"
          }`}
        >
          1 Person Paid
        </button>
        <button
          type="button"
          onClick={() => {
            playTick?.();
            setPayerMode("multiple");
          }}
          className={`flex-1 px-3 py-1.5 rounded-md cursor-pointer transition-all ${
            payerMode === "multiple"
              ? "bg-[#ffffff] dark:bg-[#1e2129] text-[#e05332] dark:text-[#f97316] shadow-hard-sm"
              : "text-[#756f68] hover:text-[#1c1917] dark:hover:text-white"
          }`}
        >
          Multiple Payers
        </button>
      </div>

      {/* Single Payer Selector */}
      {payerMode === "single" ? (
        <div
          className={`mt-4 p-3.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] flex ${
            compact ? "flex-col gap-2" : "flex-col sm:flex-row sm:items-center justify-between gap-3"
          }`}
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#e05332]" />
            <span className="text-xs font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb]">
              Primary Payer:
            </span>
          </div>
          <select
            value={effectiveSinglePayerId}
            onChange={(e) => {
              setSinglePayerId(e.target.value);
              playTick?.();
            }}
            className="px-3 py-1.5 rounded-md text-xs font-mono font-bold bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] text-[#e05332] dark:text-[#f97316] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e05332]"
          >
            {friends.length === 0 ? (
              <option value="">No members added yet</option>
            ) : (
              friends.map((f) => (
                <option key={f.id} value={f.id} className="dark:bg-[#181a20] text-[#1c1917] dark:text-[#f5f2eb]">
                  {f.name} (Paid {formatCurrency(totalCheck, currency)})
                </option>
              ))
            )}
          </select>
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#756f68]">
              Upfront Paid Amount Per Member
            </span>
            {!isPaidSumMatching && (
              <span className="text-[11px] font-mono font-bold text-[#d97706] flex items-center gap-1">
                <Info className="w-3.5 h-3.5 shrink-0" />
                Paid ({formatCurrency(totalPaidSum, currency)}) ≠ Check ({formatCurrency(totalCheck, currency)})
              </span>
            )}
          </div>

          <div
            className={
              compact
                ? "space-y-2 max-h-44 overflow-y-auto pr-1"
                : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            }
          >
            {friends.map((f) => (
              <div
                key={f.id}
                className="p-2.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: f.color }}
                  />
                  <span className="text-xs font-mono font-bold truncate text-[#1c1917] dark:text-[#f5f2eb]">
                    {f.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 w-28">
                  <span className="text-xs font-mono font-bold text-[#756f68]">{currencySymbol}</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0.00"
                    value={f.paidAmount ? String(f.paidAmount) : ""}
                    onChange={(e) => onUpdatePaidAmount(f.id, e.target.value)}
                    aria-label={`${f.name} paid amount`}
                    className="w-full text-xs font-mono font-bold px-2 py-1 rounded bg-white dark:bg-[#181a20] text-[#1c1917] dark:text-[#f5f2eb] border border-[#ded8cb] dark:border-[#2e323b] focus:outline-none focus:border-[#e05332]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
