import React, { useState, useEffect, useMemo } from "react";
import QRCode from "qrcode";
import { X, QrCode, AlertTriangle } from "lucide-react";
import { formatCurrency } from "../utils/currency.js";
import { readStorage, writeStorage } from "../utils/storage.js";

const UPI_STORAGE_KEY = "quicksplit-upi-id";

export default function UpiModal({
  isOpen,
  onClose,
  amount,
  currency = "INR",
  contextLabel = "",
  partyWithShares = [],
  showToast,
  playTick
}) {
  const [upiId, setUpiId] = useState(() => readStorage(UPI_STORAGE_KEY, "yourname@upi") || "yourname@upi");
  const [selectedAmount, setSelectedAmount] = useState(null);
  const [offlineQrDataUrl, setOfflineQrDataUrl] = useState("");

  const isInr = currency === "INR";

  useEffect(() => {
    if (isOpen) {
      setSelectedAmount(null);
    }
  }, [isOpen, amount]);

  useEffect(() => {
    writeStorage(UPI_STORAGE_KEY, upiId);
  }, [upiId]);

  const activeAmount = selectedAmount !== null ? selectedAmount : Number(amount) || 0;

  const upiPaymentUrl = useMemo(() => {
    const formattedAmount = activeAmount.toFixed(2);
    const note = encodeURIComponent("QuickSplit Pro bill share");
    return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=QuickSplit&am=${formattedAmount}&cu=INR&tn=${note}`;
  }, [upiId, activeAmount]);

  useEffect(() => {
    if (!isOpen || !isInr) {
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-[#ffffff] dark:bg-[#15171c] w-full max-w-sm rounded-xl p-6 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg relative text-center font-sans">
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

        <h3 className="font-black text-lg font-heading text-[#1c1917] dark:text-white">UPI Payment Request</h3>
        <p className="text-xs font-mono text-[#756f68] dark:text-[#a39cae] mb-4">
          Generated 100% offline. Scan with GPay, PhonePe, or Paytm to pay directly.
        </p>

        {!isInr && (
          <div className="mb-4 p-3 rounded-lg bg-[#d97706]/10 border border-[#d97706]/40 text-left flex items-start gap-2 text-xs font-mono text-[#d97706]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              UPI deep links only support <strong>INR (₹)</strong> natively. Switch currency to <strong>INR</strong> to generate a valid UPI QR code for {formatCurrency(activeAmount, currency)}.
            </span>
          </div>
        )}

        <div className="mb-3 text-left font-mono">
          <label className="text-[10px] font-bold uppercase text-[#756f68] block mb-1">
            VPA / UPI ID
          </label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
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
            <img src={offlineQrDataUrl} alt="Offline UPI QR Code" className="w-44 h-44 mx-auto rounded-md" />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-xs font-mono text-[#756f68] px-3">
              {isInr ? "Rendering offline QR..." : "UPI QR unavailable for non-INR currencies"}
            </div>
          )}
        </div>

        <div className="text-xs font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] mb-4">
          Requesting {formatCurrency(activeAmount, currency)}
          {contextLabel && (
            <span className="block text-[11px] text-[#0d9488] mt-0.5">{contextLabel}</span>
          )}
        </div>

        <button
          disabled={!isInr}
          onClick={() => {
            if (!isInr) return;
            playTick();
            navigator.clipboard.writeText(upiPaymentUrl);
            showToast("UPI payment link copied!");
          }}
          className="w-full py-2.5 rounded-lg bg-[#e05332] hover:bg-[#c84324] disabled:opacity-40 disabled:pointer-events-none text-white font-mono font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
        >
          Copy UPI Deep Link
        </button>
      </div>
    </div>
  );
}
