import React, { useState, useMemo, useEffect } from "react";
import { X, Plus, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { parseReceiptDetails } from "../utils/parser.js";
import { formatCurrency } from "../utils/currency.js";

export default function SmartPasteModal({
  isOpen,
  onClose,
  friends = [],
  currency,
  onImportItems,
  showToast,
  playTick
}) {
  const [rawText, setRawText] = useState("");
  const [includeFees, setIncludeFees] = useState(true);
  const [applyTax, setApplyTax] = useState(true);
  const [applyDiscount, setApplyDiscount] = useState(true);

  const parsed = useMemo(() => parseReceiptDetails(rawText, friends), [rawText, friends]);

  useEffect(() => {
    if (isOpen) {
      setIncludeFees(true);
      setApplyTax(true);
      setApplyDiscount(true);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const totalImportCount = parsed.items.length + (includeFees ? parsed.fees.length : 0);
  const itemsSum = parsed.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const feesSum = includeFees ? parsed.fees.reduce((s, f) => s + (Number(f.price) || 0), 0) : 0;
  const computedPreviewTotal = Math.max(
    0,
    itemsSum + feesSum - (applyDiscount ? parsed.discountAmount : 0) + (applyTax ? parsed.taxAmount : 0)
  );
  const matchesPrintedTotal =
    parsed.detectedTotal > 0 && Math.abs(computedPreviewTotal - parsed.detectedTotal) < 0.05;

  const handleApply = () => {
    if (totalImportCount === 0) {
      showToast("No valid line items detected. Check format: e.g. 'Pizza 450'");
      return;
    }

    playTick();
    const itemsToImport = includeFees ? [...parsed.items, ...parsed.fees] : [...parsed.items];
    onImportItems(itemsToImport, {
      taxPercent: applyTax && parsed.taxPercent > 0 ? parsed.taxPercent : null,
      discountAmount: applyDiscount && parsed.discountAmount > 0 ? parsed.discountAmount : null
    });

    setRawText("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-[#ffffff] dark:bg-[#15171c] w-full max-w-lg rounded-xl p-6 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg relative max-h-[90vh] overflow-y-auto font-sans">
        <button
          onClick={onClose}
          aria-label="Close Smart Paste dialog"
          className="absolute top-4 right-4 p-1.5 rounded-md bg-[#f5f2eb] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-lg bg-[#0d9488]/10 text-[#0d9488] border border-[#0d9488]/30 flex items-center justify-center mx-auto mb-3">
          <FileText className="w-5 h-5" />
        </div>

        <h3 className="font-black text-lg font-heading text-center text-[#1c1917] dark:text-white">
          Smart Receipt Text Parser
        </h3>
        <p className="text-xs font-mono text-[#756f68] dark:text-[#a39cae] text-center mb-4">
          Paste text from SMS, Swiggy, Zomato, or UberEats to extract dishes, fees, tax &amp; discounts.
        </p>

        <textarea
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={`Paste receipt text here, e.g.:\n2x Margherita Pizza @ 225 = 450\nGarlic Bread 180\nDelivery Fee 45\nDiscount -50\nGST 5%: 29\nTotal: 654`}
          className="w-full p-3 text-xs font-mono rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] bg-[#f5f2eb] dark:bg-[#0f1115] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332] mb-3"
        />

        {(parsed.items.length > 0 || parsed.fees.length > 0 || parsed.taxAmount > 0 || parsed.discountAmount > 0) && (
          <div className="mb-4 space-y-3 font-mono">
            {parsed.items.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                <span className="text-[11px] font-bold uppercase text-[#0d9488] block">
                  Line Items ({parsed.items.length}):
                </span>
                {parsed.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#0d9488]/10 border border-[#0d9488]/30 text-xs"
                  >
                    <span className="font-semibold truncate text-[#1c1917] dark:text-[#f5f2eb]">{item.name}</span>
                    <span className="font-black text-[#0d9488]">
                      {formatCurrency(Number(item.price), currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Detected Adjustments & Fees Toggles */}
            {(parsed.fees.length > 0 || parsed.taxAmount > 0 || parsed.discountAmount > 0) && (
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] space-y-2 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#756f68] block">
                  Detected Extras &amp; Adjustments
                </span>

                {parsed.fees.length > 0 && (
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeFees}
                        onChange={(e) => setIncludeFees(e.target.checked)}
                        className="accent-[#e05332] cursor-pointer"
                      />
                      <span>
                        Import {parsed.fees.length} {parsed.fees.length === 1 ? "fee" : "fees"} (
                        {parsed.fees.map((f) => f.name).join(", ")})
                      </span>
                    </span>
                    <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">
                      +{formatCurrency(parsed.fees.reduce((s, f) => s + Number(f.price), 0), currency)}
                    </span>
                  </label>
                )}

                {parsed.taxAmount > 0 && (
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={applyTax}
                        onChange={(e) => setApplyTax(e.target.checked)}
                        className="accent-[#e05332] cursor-pointer"
                      />
                      <span>Apply detected tax ({parsed.taxPercent}%)</span>
                    </span>
                    <span className="font-bold text-[#d97706]">
                      +{formatCurrency(parsed.taxAmount, currency)}
                    </span>
                  </label>
                )}

                {parsed.discountAmount > 0 && (
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={applyDiscount}
                        onChange={(e) => setApplyDiscount(e.target.checked)}
                        className="accent-[#e05332] cursor-pointer"
                      />
                      <span>Apply detected discount</span>
                    </span>
                    <span className="font-bold text-[#0d9488]">
                      -{formatCurrency(parsed.discountAmount, currency)}
                    </span>
                  </label>
                )}
              </div>
            )}

            {/* Total Cross-Check Pill */}
            {parsed.detectedTotal > 0 && (
              <div
                className={`flex items-center justify-between p-2.5 rounded-lg border text-[11px] font-bold ${
                  matchesPrintedTotal
                    ? "bg-[#0d9488]/10 border-[#0d9488]/40 text-[#0d9488]"
                    : "bg-[#d97706]/10 border-[#d97706]/40 text-[#d97706]"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {matchesPrintedTotal ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  Printed Total: {formatCurrency(parsed.detectedTotal, currency)}
                </span>
                <span>Parsed Est: {formatCurrency(computedPreviewTotal, currency)}</span>
              </div>
            )}
          </div>
        )}

        <button
          onClick={handleApply}
          disabled={totalImportCount === 0}
          className="w-full py-2.5 rounded-lg bg-[#e05332] hover:bg-[#c84324] disabled:opacity-40 disabled:pointer-events-none text-white font-mono font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Import {totalImportCount > 0 ? `${totalImportCount} Items` : "Items"} into Order</span>
        </button>
      </div>
    </div>
  );
}
