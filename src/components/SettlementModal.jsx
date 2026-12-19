import React from "react";
import { X, Handshake, ArrowRight, Copy, QrCode, MessageSquare } from "lucide-react";
import { formatSettlementPlanText } from "../utils/receipt.js";
import { buildPaymentNudgeText, getMemberUpiId } from "../utils/upi.js";
import PayerAllocationControls from "./PayerAllocationControls.jsx";

export default function SettlementModal({
  isOpen,
  onClose,
  friends,
  settlements,
  totalCheck,
  sessionTitle = "",
  payerMode,
  setPayerMode,
  singlePayerId,
  setSinglePayerId,
  onUpdatePaidAmount,
  onOpenQR,
  currency,
  showToast,
  playTick
}) {
  if (!isOpen) return null;

  const handleCopySettlements = () => {
    playTick();
    if (settlements.length === 0) {
      showToast("All balances are already settled!");
      return;
    }
    navigator.clipboard.writeText(formatSettlementPlanText(settlements, totalCheck, currency));
    showToast("Settlement plan copied to clipboard!");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-[#ffffff] dark:bg-[#15171c] w-full max-w-md rounded-xl p-6 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg relative font-sans">
        <button
          onClick={onClose}
          aria-label="Close settlement dialog"
          className="absolute top-4 right-4 p-1.5 rounded-md bg-[#f5f2eb] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-lg bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30 flex items-center justify-center mx-auto mb-3">
          <Handshake className="w-5 h-5" />
        </div>

        <h3 className="font-black text-lg font-heading text-center text-[#1c1917] dark:text-white">Who Owes Whom?</h3>
        <p className="text-xs font-mono text-[#756f68] dark:text-[#a39cae] text-center mb-4">
          Select who paid to compute minimal peer-to-peer transfers.
        </p>

        <div className="mb-4">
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
            compact
          />
        </div>

        {/* Calculated Settlement Transfers */}
        <div className="space-y-2 mb-4 font-mono">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#756f68] block">
            Calculated Transfers ({settlements.length}):
          </span>

          {settlements.length === 0 ? (
            <div className="p-3 text-center text-xs text-[#0d9488] font-bold bg-[#0d9488]/10 border border-[#0d9488]/30 rounded-lg">
              ✓ All shares are already settled!
            </div>
          ) : (
            settlements.map((s, idx) => {
              const creditor = friends.find((f) => f.id === s.toId || f.name === s.to);
              const creditorVpa = creditor?.upiId || getMemberUpiId(s.to);
              return (
                <div
                  key={`${s.fromId}-${s.toId}-${idx}`}
                  className="p-2.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">{s.from}</span>
                      <ArrowRight className="w-3 h-3 text-[#e05332] shrink-0" />
                      <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">{s.to}</span>
                    </div>
                    <span className="font-black text-[#0d9488] shrink-0 ml-2">
                      {s.formatted}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onOpenQR && (
                      <button
                        type="button"
                        onClick={() => {
                          playTick?.();
                          onOpenQR({
                            amount: s.amount,
                            currency,
                            label: `${s.from} ➔ ${s.to}`,
                            payeeName: s.to,
                            payerName: s.from,
                            initialUpiId: creditorVpa,
                            note: sessionTitle || "QuickSplit settlement"
                          });
                        }}
                        className="flex-1 py-1 px-2 rounded bg-white dark:bg-[#181a20] border border-[#1c1917] dark:border-[#2e323b] text-[10px] font-bold cursor-pointer flex items-center justify-center gap-1 hover:border-[#e05332]"
                      >
                        <QrCode className="w-3 h-3 text-[#e05332]" />
                        {currency === "INR" ? "QR / Pay" : "Pay Info"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        playTick?.();
                        const msg = buildPaymentNudgeText({
                          fromName: s.from,
                          toName: s.to,
                          amountFormatted: s.formatted,
                          upiId: creditorVpa,
                          sessionTitle: sessionTitle || "our bill split"
                        });
                        navigator.clipboard?.writeText(msg);
                        showToast(`Copied nudge for ${s.from}!`);
                      }}
                      className="flex-1 py-1 px-2 rounded bg-white dark:bg-[#181a20] border border-[#1c1917] dark:border-[#2e323b] text-[10px] font-bold cursor-pointer flex items-center justify-center gap-1 hover:border-[#0d9488]"
                    >
                      <MessageSquare className="w-3 h-3 text-[#0d9488]" />
                      Nudge
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          onClick={handleCopySettlements}
          className="w-full py-2.5 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white font-mono font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copy Settlement Plan</span>
        </button>
      </div>
    </div>
  );
}
