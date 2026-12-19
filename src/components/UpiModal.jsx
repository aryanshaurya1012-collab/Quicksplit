import React, { useState, useEffect, useMemo } from "react";
import QRCode from "qrcode";
import { X, QrCode, AlertTriangle, Copy, ExternalLink, MessageSquare } from "lucide-react";
import { formatCurrency } from "../utils/currency.js";
import { readStorage, writeStorage } from "../utils/storage.js";
import {
  buildUpiPaymentUri,
  buildPaymentNudgeText,
  getMemberUpiId,
  saveMemberUpiId,
  isValidUpiId
} from "../utils/upi.js";

const UPI_STORAGE_KEY = "quicksplit-upi-id";

export default function UpiModal({
  isOpen,
  onClose,
  amount,
  currency = "INR",
  contextLabel = "",
  payeeName = "",
  payerName = "",
  initialUpiId = "",
  note = "",
  sessionTitle = "",
  partyWithShares = [],
  onMemberUpiSaved,
  showToast,
  playTick
}) {
  const [upiId, setUpiId] = useState(
    () => readStorage(UPI_STORAGE_KEY, "yourname@upi") || "yourname@upi"
  );
  const [selectedAmount, setSelectedAmount] = useState(null);
  const [offlineQrDataUrl, setOfflineQrDataUrl] = useState("");

  const isInr = currency === "INR";

  // Pre-fill creditor's saved UPI ID when opening for a specific transfer, or default VPA otherwise
  useEffect(() => {
    if (!isOpen) return;
    setSelectedAmount(null);

    if (payeeName) {
      const directoryVpa = getMemberUpiId(payeeName);
      const fallbackDefault = readStorage(UPI_STORAGE_KEY, "") || "";
      setUpiId(initialUpiId || directoryVpa || fallbackDefault || "yourname@upi");
    } else {
      setUpiId(initialUpiId || readStorage(UPI_STORAGE_KEY, "yourname@upi") || "yourname@upi");
    }
  }, [isOpen, amount, payeeName, initialUpiId]);

  const handleUpiChange = (nextValue) => {
    setUpiId(nextValue);
    const trimmed = nextValue.trim();
    if (payeeName) {
      if (trimmed && trimmed !== "yourname@upi") {
        saveMemberUpiId(payeeName, trimmed);
        onMemberUpiSaved?.(payeeName, trimmed);
      }
    } else {
      writeStorage(UPI_STORAGE_KEY, nextValue);
    }
  };

  const activeAmount = selectedAmount !== null ? selectedAmount : Number(amount) || 0;
  const effectiveNote = note || contextLabel || sessionTitle || "QuickSplit Pro bill share";

  const upiPaymentUrl = useMemo(
    () =>
      buildUpiPaymentUri({
        upiId,
        payeeName: payeeName || "QuickSplit",
        amount: activeAmount,
        note: effectiveNote,
        currency
      }),
    [upiId, payeeName, activeAmount, effectiveNote, currency]
  );

  const hasValidVpa = isValidUpiId(upiId);

  useEffect(() => {
    if (!isOpen || !isInr || !upiPaymentUrl) {
      setOfflineQrDataUrl("");
      return;
    }

    let isMounted = true;
    QRCode.toDataURL(upiPaymentUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: "#1c1917",
        light: "#ffffff"
      }
    })
      .then((url) => {
        if (isMounted) setOfflineQrDataUrl(url);
      })
      .catch(() => {
        if (isMounted) setOfflineQrDataUrl("");
      });

    return () => {
      isMounted = false;
    };
  }, [upiPaymentUrl, isOpen, isInr]);

  if (!isOpen) return null;

  const nudgeText = buildPaymentNudgeText({
    fromName: payerName || "there",
    toName: payeeName || "me",
    amountFormatted: formatCurrency(activeAmount, currency),
    upiId: upiId.trim(),
    sessionTitle: sessionTitle || contextLabel || "our split"
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-[#ffffff] dark:bg-[#15171c] w-full max-w-sm rounded-xl p-6 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg relative text-center font-sans max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Close UPI QR dialog"
          className="absolute top-4 right-4 p-1.5 rounded-md bg-[#f5f2eb] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-lg bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30 flex items-center justify-center mx-auto mb-3">
          <QrCode className="w-5 h-5" />
        </div>

        <h3 className="font-black text-lg font-heading text-[#1c1917] dark:text-white">
          {payeeName ? `Pay ${payeeName}` : "UPI Payment Request"}
        </h3>
        <p className="text-xs font-mono text-[#756f68] dark:text-[#a39cae] mb-4">
          {payerName && payeeName
            ? `${payerName} ➔ ${payeeName} · Generated 100% offline`
            : "Generated 100% offline. Scan with GPay, PhonePe, or Paytm."}
        </p>

        {!isInr && (
          <div className="mb-4 p-3 rounded-lg bg-[#d97706]/10 border border-[#d97706]/40 text-left flex items-start gap-2 text-xs font-mono text-[#d97706]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              UPI deep links only support <strong>INR (₹)</strong> natively. Switch currency to{" "}
              <strong>INR</strong> for QR payments, or copy the WhatsApp nudge below.
            </span>
          </div>
        )}

        <div className="mb-3 text-left font-mono">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold uppercase text-[#756f68]">
              {payeeName ? `${payeeName}'s UPI ID` : "Creditor VPA / UPI ID"}
            </label>
            {payeeName && hasValidVpa && upiId.trim() !== "yourname@upi" && (
              <span className="text-[10px] font-bold text-[#0d9488]">Saved to directory</span>
            )}
          </div>
          <input
            type="text"
            value={upiId}
            onChange={(e) => handleUpiChange(e.target.value)}
            placeholder="e.g. mobile@upi or name@okaxis"
            className="w-full px-3 py-2 text-xs font-bold rounded-lg border-2 border-[#1c1917] dark:border-[#2e323b] bg-[#f5f2eb] dark:bg-[#0f1115] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
          />
        </div>

        {partyWithShares.length > 0 && (
          <div className="mb-3 text-left font-mono">
            <span className="text-[10px] font-bold uppercase text-[#756f68] block mb-1">
              Quick Pick Member Share:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {partyWithShares.map((member) => {
                const share = Number(member.totalShare) || 0;
                const isSelected = selectedAmount === share;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      playTick?.();
                      setSelectedAmount(share);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#e05332] text-white border-[#1c1917]"
                        : "bg-[#f5f2eb] dark:bg-[#1e2129] text-[#1c1917] dark:text-[#f5f2eb] border-[#ded8cb] dark:border-[#2e323b]"
                    }`}
                  >
                    {member.name}: {formatCurrency(share, currency)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="bg-white p-3 rounded-xl border-2 border-[#1c1917] inline-block shadow-hard-sm mb-3">
          {isInr && offlineQrDataUrl ? (
            <img
              src={offlineQrDataUrl}
              alt="Offline UPI QR Code"
              className="w-44 h-44 mx-auto rounded-md"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-xs font-mono text-[#756f68] px-3">
              {!isInr
                ? "UPI QR unavailable for non-INR currencies"
                : !hasValidVpa
                ? "Enter a valid VPA (name@bank)"
                : activeAmount <= 0
                ? "Enter an amount > 0"
                : "Rendering offline QR..."}
            </div>
          )}
        </div>

        <div className="text-xs font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] mb-4">
          Requesting {formatCurrency(activeAmount, currency)}
          {contextLabel && (
            <span className="block text-[11px] text-[#0d9488] mt-0.5">{contextLabel}</span>
          )}
        </div>

        <div className="space-y-2 font-mono">
          {isInr && upiPaymentUrl && (
            <a
              href={upiPaymentUrl}
              onClick={() => playTick?.()}
              className="w-full py-2.5 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open UPI App
            </a>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isInr || !upiPaymentUrl}
              onClick={() => {
                if (!upiPaymentUrl) return;
                playTick?.();
                navigator.clipboard?.writeText(upiPaymentUrl);
                showToast?.("UPI deep link copied!");
              }}
              className="py-2 px-2.5 rounded-lg bg-[#e05332] hover:bg-[#c84324] disabled:opacity-40 disabled:pointer-events-none text-white font-bold text-[11px] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1"
            >
              <Copy className="w-3 h-3" />
              Copy UPI Link
            </button>

            <button
              type="button"
              onClick={() => {
                playTick?.();
                navigator.clipboard?.writeText(nudgeText);
                showToast?.("WhatsApp nudge copied!");
              }}
              className="py-2 px-2.5 rounded-lg bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] font-bold text-[11px] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1"
            >
              <MessageSquare className="w-3 h-3 text-[#0d9488]" />
              Copy Nudge
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
