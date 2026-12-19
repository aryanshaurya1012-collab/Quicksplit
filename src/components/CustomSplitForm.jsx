import React from "react";
import { Scale, Percent, Hash, Minus, Plus, CheckCircle2, AlertTriangle, Wand2 } from "lucide-react";
import { CURRENCIES } from "../constants/index.js";
import { formatCurrency } from "../utils/currency.js";
import { roundCurrency, reconcileAmountsByLargestRemainder } from "../utils/math.js";

const SHARE_PRESETS = [0.5, 1, 1.5, 2, 3];

export default function CustomSplitForm({
  mode,
  friends = [],
  customValues = {},
  onChangeValue,
  onBulkSetValues,
  activeSplit = {},
  currency = "INR",
  playTick,
  showToast
}) {
  const symbol = CURRENCIES[currency]?.symbol || "$";
  const breakdown = Array.isArray(activeSplit.breakdown) ? activeSplit.breakdown : [];

  const getBreakdownForFriend = (id) => breakdown.find((b) => b.id === id);

  const handleStepShare = (friendId, delta) => {
    playTick?.();
    const currentRaw = customValues[friendId];
    const current = currentRaw === undefined || currentRaw === "" ? 1 : Number(currentRaw) || 0;
    const next = Math.max(0, Math.round((current + delta) * 2) / 2);
    onChangeValue(friendId, next);
  };

  const handleAutoBalancePercent = () => {
    if (friends.length === 0) return;
    playTick?.();

    const currentVals = friends.map((f) => {
      const n = Number(customValues[f.id]);
      return Number.isFinite(n) && n > 0 ? n : 0;
    });
    const zeroIndices = currentVals
      .map((v, i) => (v === 0 ? i : -1))
      .filter((i) => i !== -1);
    const currentSum = roundCurrency(currentVals.reduce((a, b) => a + b, 0));
    const remainder = roundCurrency(100 - currentSum);

    const nextMap = { ...customValues };

    if (zeroIndices.length > 0 && remainder > 0) {
      const shares = reconcileAmountsByLargestRemainder(
        zeroIndices.map(() => 1),
        remainder
      );
      zeroIndices.forEach((idx, sIdx) => {
        nextMap[friends[idx].id] = roundCurrency(shares[sIdx]);
      });
    } else if (currentSum > 0) {
      const normalized = reconcileAmountsByLargestRemainder(currentVals, 100);
      friends.forEach((f, idx) => {
        nextMap[f.id] = roundCurrency(normalized[idx]);
      });
    } else {
      const equal = reconcileAmountsByLargestRemainder(
        friends.map(() => 1),
        100
      );
      friends.forEach((f, idx) => {
        nextMap[f.id] = roundCurrency(equal[idx]);
      });
    }

    onBulkSetValues(nextMap);
    showToast?.("Auto-balanced percentages to 100%");
  };

  const handleSplitExactRemainder = () => {
    if (friends.length === 0) return;
    playTick?.();

    const target = Number(activeSplit.targetAmount ?? activeSplit.discountedSubtotal) || 0;
    const currentVals = friends.map((f) => {
      const n = Number(customValues[f.id]);
      return Number.isFinite(n) && n > 0 ? roundCurrency(n) : 0;
    });
    const assignedSum = roundCurrency(currentVals.reduce((a, b) => a + b, 0));
    const remaining = roundCurrency(target - assignedSum);

    const nextMap = { ...customValues };
    const zeroIndices = currentVals
      .map((v, i) => (v === 0 ? i : -1))
      .filter((i) => i !== -1);

    if (remaining > 0 && zeroIndices.length > 0) {
      const distributed = reconcileAmountsByLargestRemainder(
        zeroIndices.map(() => 1),
        remaining
      );
      zeroIndices.forEach((idx, dIdx) => {
        nextMap[friends[idx].id] = roundCurrency(distributed[dIdx]);
      });
    } else if (remaining > 0) {
      const extra = reconcileAmountsByLargestRemainder(
        friends.map(() => 1),
        remaining
      );
      friends.forEach((f, idx) => {
        nextMap[f.id] = roundCurrency(currentVals[idx] + extra[idx]);
      });
    } else {
      const reset = reconcileAmountsByLargestRemainder(
        friends.map(() => 1),
        target
      );
      friends.forEach((f, idx) => {
        nextMap[f.id] = roundCurrency(reset[idx]);
      });
    }

    onBulkSetValues(nextMap);
    showToast?.("Balanced exact amounts to subtotal");
  };

  const percentSum = roundCurrency(Number(activeSplit.percentSum) || 0);
  const percentBalanced = Math.abs(percentSum - 100) <= 0.01;
  const targetAmount = roundCurrency(Number(activeSplit.targetAmount ?? activeSplit.discountedSubtotal) || 0);
  const remainingAmount = roundCurrency(Number(activeSplit.remainingAmount) || 0);
  const exactBalanced = Math.abs(remainingAmount) <= 0.01;

  return (
    <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl p-5 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {mode === "shares" && <Scale className="w-4 h-4 text-[#e05332]" />}
          {mode === "percent" && <Percent className="w-4 h-4 text-[#0d9488]" />}
          {mode === "exact" && <Hash className="w-4 h-4 text-[#d97706]" />}
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#1c1917] dark:text-[#f5f2eb]">
            {mode === "shares"
              ? "Split by Shares / Weights"
              : mode === "percent"
              ? "Split by Percentage (%)"
              : "Exact Amount Overrides"}
          </span>
        </div>

        {mode === "shares" && (
          <span className="px-2 py-0.5 rounded bg-[#f5f2eb] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[11px] font-mono font-bold text-[#0d9488]">
            Total: {roundCurrency(Number(activeSplit.totalWeight) || 0)}x
          </span>
        )}
      </div>

      {/* Mode-Specific Live Audit Bars */}
      {mode === "percent" && (
        <div className="p-3 rounded-xl bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917]/20 dark:border-[#2e323b] space-y-2 font-mono">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold">
              {percentBalanced ? (
                <CheckCircle2 className="w-4 h-4 text-[#0d9488]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#e05332]" />
              )}
              <span className={percentBalanced ? "text-[#0d9488]" : "text-[#e05332]"}>
                Assigned: {percentSum}% / 100%
              </span>
            </span>
            <button
              type="button"
              onClick={handleAutoBalancePercent}
              className="px-2.5 py-1 rounded-md bg-[#1c1917] dark:bg-[#f5f2eb] text-white dark:text-[#1c1917] text-[10px] font-bold flex items-center gap-1 cursor-pointer hover:bg-[#e05332] hover:text-white transition-colors"
            >
              <Wand2 className="w-3 h-3" />
              Auto-Balance Remainder
            </button>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#ded8cb] dark:bg-[#242832] overflow-hidden border border-[#1c1917]/20">
            <div
              className={`h-full transition-all duration-200 ${
                percentBalanced ? "bg-[#0d9488]" : "bg-[#e05332]"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, percentSum))}%` }}
            />
          </div>
        </div>
      )}

      {mode === "exact" && (
        <div className="p-3 rounded-xl bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917]/20 dark:border-[#2e323b] space-y-2 font-mono">
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold">
              {exactBalanced ? (
                <CheckCircle2 className="w-4 h-4 text-[#0d9488]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#e05332]" />
              )}
              <span className={exactBalanced ? "text-[#0d9488]" : "text-[#e05332]"}>
                {exactBalanced
                  ? "Balanced to subtotal"
                  : `Remaining: ${formatCurrency(remainingAmount, currency)}`}
              </span>
            </span>
            <button
              type="button"
              onClick={handleSplitExactRemainder}
              className="px-2.5 py-1 rounded-md bg-[#1c1917] dark:bg-[#f5f2eb] text-white dark:text-[#1c1917] text-[10px] font-bold flex items-center gap-1 cursor-pointer hover:bg-[#0d9488] hover:text-white transition-colors"
            >
              <Wand2 className="w-3 h-3" />
              Split Remainder Equally
            </button>
          </div>
          <p className="text-[10px] text-[#756f68] dark:text-[#9ca3af]">
            Target subtotal: {formatCurrency(targetAmount, currency)} · Tax &amp; tip prorate proportionally.
          </p>
        </div>
      )}

      {/* Per-Friend Controls */}
      <div className="space-y-2.5">
        {friends.map((friend) => {
          const entry = getBreakdownForFriend(friend.id);
          const shareTotal = entry ? entry.totalShare : 0;
          const currentRaw = customValues[friend.id];

          return (
            <div
              key={friend.id}
              className="p-3 rounded-xl bg-[#f5f2eb]/70 dark:bg-[#0f1115] border-2 border-[#ded8cb] dark:border-[#2e323b] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-mono font-bold shrink-0 border-2 border-[#1c1917] dark:border-[#2e323b]"
                    style={{ backgroundColor: friend.color }}
                  >
                    {friend.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[#1c1917] dark:text-[#f5f2eb] truncate">
                      {friend.name}
                    </div>
                    <div className="text-[10px] font-mono text-[#756f68] dark:text-[#9ca3af]">
                      Final: <span className="font-bold text-[#0d9488]">{formatCurrency(shareTotal, currency)}</span>
                    </div>
                  </div>
                </div>

                {/* Mode-Specific Right Control */}
                {mode === "shares" && (
                  <div className="flex items-center gap-1.5 font-mono">
                    <button
                      type="button"
                      onClick={() => handleStepShare(friend.id, -0.5)}
                      aria-label={`Decrease weight for ${friend.name}`}
                      className="w-7 h-7 rounded-md bg-white dark:bg-[#1e2129] border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center cursor-pointer hover:bg-[#ede7dc]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-11 text-center text-xs font-black text-[#e05332]">
                      {currentRaw === undefined || currentRaw === "" ? 1 : Number(currentRaw)}x
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepShare(friend.id, 0.5)}
                      aria-label={`Increase weight for ${friend.name}`}
                      className="w-7 h-7 rounded-md bg-white dark:bg-[#1e2129] border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center cursor-pointer hover:bg-[#ede7dc]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {mode === "percent" && (
                  <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] w-24 font-mono">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={currentRaw === undefined ? "" : currentRaw}
                      placeholder="0"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeValue(friend.id, val === "" ? "" : Math.max(0, parseFloat(val) || 0));
                      }}
                      className="w-full text-right text-xs font-bold bg-transparent focus:outline-none text-[#1c1917] dark:text-[#f5f2eb]"
                    />
                    <span className="text-xs font-bold text-[#756f68]">%</span>
                  </div>
                )}

                {mode === "exact" && (
                  <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] w-28 font-mono">
                    <span className="text-xs font-bold text-[#756f68]">{symbol}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={currentRaw === undefined ? "" : currentRaw}
                      placeholder="0.00"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeValue(friend.id, val === "" ? "" : Math.max(0, parseFloat(val) || 0));
                      }}
                      className="w-full text-right text-xs font-bold bg-transparent focus:outline-none text-[#1c1917] dark:text-[#f5f2eb]"
                    />
                  </div>
                )}
              </div>

              {/* Quick Weight Chips for Shares mode */}
              {mode === "shares" && (
                <div className="flex items-center gap-1 pl-9 flex-wrap font-mono">
                  {SHARE_PRESETS.map((preset) => {
                    const activeWeight =
                      currentRaw === undefined || currentRaw === "" ? 1 : Number(currentRaw);
                    const isSelected = Math.abs(activeWeight - preset) < 0.001;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          playTick?.();
                          onChangeValue(friend.id, preset);
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded border cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#e05332] text-white border-[#1c1917]"
                            : "bg-white dark:bg-[#181a20] text-[#756f68] border-[#ded8cb] dark:border-[#2e323b] hover:border-[#e05332]"
                        }`}
                      >
                        {preset}x
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
