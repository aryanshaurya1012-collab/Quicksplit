import React from "react";
import {
  Handshake,
  ArrowRight,
  Copy,
  CheckCircle2,
  DollarSign,
  QrCode,
  TrendingUp,
  TrendingDown,
  MessageSquare
} from "lucide-react";
import { formatCurrency } from "../utils/currency.js";
import { formatSettlementPlanText } from "../utils/receipt.js";
import { buildPaymentNudgeText, getMemberUpiId } from "../utils/upi.js";
import PayerAllocationControls from "./PayerAllocationControls.jsx";

export default function SettlementLedgerView({
  friends,
  partyWithShares,
  settlements,
  totalCheck,
  sessionTitle = "",
  payerMode,
  setPayerMode,
  singlePayerId,
  setSinglePayerId,
  onUpdatePaidAmount,
  currency,
  onOpenQR,
  showToast,
  playTick
}) {
  const handleCopyPlan = () => {
    playTick();
    if (settlements.length === 0) {
      showToast("All balances are already even!");
      return;
    }

    navigator.clipboard.writeText(formatSettlementPlanText(settlements, totalCheck, currency));
    showToast("Settlement plan copied for chat! ✨");
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Payer Controls */}
      <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 sm:p-6 shadow-hard space-y-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#e05332] dark:text-[#f97316] block mb-1">
            Debt Minimization Ledger
          </span>
          <h2 className="text-2xl sm:text-3xl font-black font-heading tracking-tight">Who Owes Whom</h2>
          <p className="text-xs text-[#756f68] dark:text-[#a39cae] mt-1">
            Record upfront card and cash payments to calculate the fewest direct peer-to-peer transfers.
          </p>
        </div>

        <PayerAllocationControls
          friends={friends}
          payerMode={payerMode}
          setPayerMode={setPayerMode}
          singlePayerId={singlePayerId}
          setSinglePayerId={setSinglePayerId}
          onUpdatePaidAmount={onUpdatePaidAmount}
          totalCheck={totalCheck}
          currency={currency}
          playTick={playTick}
        />
      </div>

      {/* Grid: Balances Matrix (Left) & Minimized Payments (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left: Net Balances Card (7 cols) */}
        <div className="lg:col-span-7 bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
          <div className="flex items-center justify-between border-b border-[#ded8cb] dark:border-white/10 pb-3">
            <h3 className="font-black text-base font-heading flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#e05332]" />
              Individual Net Balances
            </h3>
            <span className="text-[11px] font-mono text-[#756f68]">
              Fair Share vs Upfront Paid
            </span>
          </div>

          <div className="divide-y divide-[#ded8cb] dark:divide-white/5">
            {partyWithShares.map((friend) => {
              const isCreditor = friend.netBalance > 0.01;
              const isDebtor = friend.netBalance < -0.01;
              const isEven = !isCreditor && !isDebtor;

              return (
                <div key={friend.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-mono font-bold shrink-0 border-2 border-[#1c1917] dark:border-[#2e323b]"
                      style={{ backgroundColor: friend.color }}
                    >
                      {friend.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate text-[#1c1917] dark:text-[#f5f2eb]">{friend.name}</div>
                      <div className="text-[11px] font-mono text-[#756f68] dark:text-[#a39cae]">
                        Share: {formatCurrency(friend.totalShare, currency)} • Paid: {formatCurrency(friend.paidAmount, currency)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {isCreditor && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-[#0d9488]/10 text-[#0d9488] border border-[#0d9488]/30">
                        <TrendingUp className="w-3 h-3" />
                        Receives +{formatCurrency(friend.netBalance, currency)}
                      </span>
                    )}
                    {isDebtor && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-[#e05332]/10 text-[#e05332] dark:text-[#f97316] border border-[#e05332]/30">
                        <TrendingDown className="w-3 h-3" />
                        Owes -{formatCurrency(Math.abs(friend.netBalance), currency)}
                      </span>
                    )}
                    {isEven && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-[#f5f2eb] dark:bg-white/5 text-[#756f68] border border-[#ded8cb] dark:border-white/10">
                        <CheckCircle2 className="w-3 h-3" />
                        Settled
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Minimized Payment Transactions (5 cols) */}
        <div className="lg:col-span-5 bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
          <div className="flex items-center justify-between border-b border-[#ded8cb] dark:border-white/10 pb-3">
            <h3 className="font-black text-base font-heading flex items-center gap-2">
              <Handshake className="w-4 h-4 text-[#0d9488]" />
              Optimal Settlement Plan
            </h3>
            <span className="text-[11px] font-mono text-[#0d9488] font-bold">
              {settlements.length} {settlements.length === 1 ? "Transfer" : "Transfers"}
            </span>
          </div>

          {settlements.length === 0 ? (
            <div className="text-center py-8 px-4 rounded-xl border-2 border-dashed border-[#ded8cb] dark:border-white/10 font-mono">
              <CheckCircle2 className="w-8 h-8 text-[#0d9488] mx-auto mb-2" />
              <p className="font-bold text-sm">Everyone is all square!</p>
              <p className="text-xs text-[#756f68] mt-1">
                No debts or transfers are required for this check.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 font-mono">
              {settlements.map((s, idx) => {
                const creditor = friends.find((f) => f.id === s.toId || f.name === s.to);
                const creditorVpa = creditor?.upiId || getMemberUpiId(s.to);
                return (
                  <div
                    key={`${s.fromId}-${s.toId}-${idx}`}
                    className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-xs truncate">{s.from}</span>
                        <ArrowRight className="w-3 h-3 text-[#e05332] shrink-0" />
                        <span className="font-bold text-xs truncate">{s.to}</span>
                      </div>

                      <span className="font-black text-sm text-[#0d9488] shrink-0">
                        {s.formatted}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          playTick();
                          onOpenQR?.({
                            amount: s.amount,
                            currency,
                            label: `${s.from} ➔ ${s.to}`,
                            payeeName: s.to,
                            payerName: s.from,
                            initialUpiId: creditorVpa,
                            note: sessionTitle || "QuickSplit settlement"
                          });
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] hover:border-[#e05332] border border-[#1c1917] dark:border-[#2e323b] text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1"
                        title={`Pay ${s.to} via UPI`}
                      >
                        <QrCode className="w-3 h-3 text-[#e05332]" />
                        {currency === "INR" ? "QR / Pay" : "Pay Info"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playTick();
                          const msg = buildPaymentNudgeText({
                            fromName: s.from,
                            toName: s.to,
                            amountFormatted: s.formatted,
                            upiId: creditorVpa,
                            sessionTitle: sessionTitle || "our bill split"
                          });
                          navigator.clipboard?.writeText(msg);
                          showToast(`Copied payment nudge for ${s.from}!`);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] hover:border-[#0d9488] border border-[#1c1917] dark:border-[#2e323b] text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1"
                        title={`Copy WhatsApp reminder for ${s.from}`}
                      >
                        <MessageSquare className="w-3 h-3 text-[#0d9488]" />
                        Nudge
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={handleCopyPlan}
              className="w-full py-2.5 px-3 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Settlement Plan for Chat
            </button>

            {currency === "INR" && (
              <button
                onClick={() => {
                  playTick();
                  onOpenQR();
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <QrCode className="w-3.5 h-3.5 text-[#e05332]" />
                Generate UPI Payment QR Code
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
