import React, { useMemo, useRef, useState, useEffect } from "react";
import * as htmlToImage from "html-to-image";
import {
  Copy,
  Share2,
  BookmarkPlus,
  Printer,
  QrCode,
  Download,
  FileSpreadsheet,
  Handshake,
  Clock
} from "lucide-react";
import { formatCurrency, formatTip } from "../utils/currency.js";

const BARCODE_WEIGHTS = [2, 4, 1, 3, 2, 5, 1, 4, 2, 3, 1, 5, 3, 2, 4, 1, 3, 2, 4, 1, 5, 2, 3, 1, 4, 2, 3, 1, 5, 2];

export default function ReceiptCard({
  splitMode,
  activeSplit,
  partyWithShares = [],
  currency,
  friends,
  items,
  toggleFriendPaid,
  onCopy,
  onShare,
  onSave,
  onPrint,
  onOpenQR,
  onOpenSettlement,
  onExportCSV,
  feedCount = 0,
  onPlayPaperFeed,
  showToast,
  playTick
}) {
  const receiptCardRef = useRef(null);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isFeeding, setIsFeeding] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, sheenX: 50, sheenY: 50, active: false });
  const [tiltAllowed, setTiltAllowed] = useState(false);

  const isItemized = splitMode === "itemized";
  const isCustomMode = splitMode === "shares" || splitMode === "percent" || splitMode === "exact";
  const showTotalCallout = isItemized || isCustomMode;
  const breakdownList = partyWithShares.length > 0 ? partyWithShares : friends;

  // Enable subtle 3D tilt strictly on non-touch desktop pointers without reduced-motion preference
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => setTiltAllowed(hoverQuery.matches && !motionQuery.matches);
    update();

    hoverQuery.addEventListener?.("change", update);
    motionQuery.addEventListener?.("change", update);
    return () => {
      hoverQuery.removeEventListener?.("change", update);
      motionQuery.removeEventListener?.("change", update);
    };
  }, []);

  // Trigger thermal feed micro-animation whenever feedCount increments
  useEffect(() => {
    if (!feedCount) return undefined;
    setIsFeeding(true);
    const timer = setTimeout(() => setIsFeeding(false), 420);
    return () => clearTimeout(timer);
  }, [feedCount]);

  const handlePointerMove = (e) => {
    if (!tiltAllowed || isExportingImage || !receiptCardRef.current) return;
    const rect = receiptCardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    const maxDeg = 3.5;

    setTilt({
      rotateX: -(normY * 2) * maxDeg,
      rotateY: (normX * 2) * maxDeg,
      sheenX: ((normX + 0.5) * 100),
      sheenY: ((normY + 0.5) * 100),
      active: true
    });
  };

  const handlePointerLeave = () => {
    if (tilt.active) {
      setTilt({ rotateX: 0, rotateY: 0, sheenX: 50, sheenY: 50, active: false });
    }
  };

  const voucherSerial = useMemo(() => {
    const seed = Math.round((Number(activeSplit.total) || 0) * 100) + friends.length * 137 + items.length * 41;
    return `QS-${String((seed % 899999) + 100000)}`;
  }, [activeSplit.total, friends.length, items.length]);

  const handleDownloadImage = async () => {
    if (!receiptCardRef.current) return;
    playTick();
    onPlayPaperFeed?.();
    setTilt({ rotateX: 0, rotateY: 0, sheenX: 50, sheenY: 50, active: false });
    setIsExportingImage(true);
    showToast("Rendering receipt card image...");

    const el = receiptCardRef.current;
    const prevTransform = el.style.transform;
    el.style.transform = "none";

    try {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const dataUrl = await htmlToImage.toPng(el, {
        pixelRatio: 2,
        backgroundColor: document.documentElement.classList.contains("dark") ? "#0f1115" : "#f5f2eb"
      });

      const link = document.createElement("a");
      link.download = `QuickSplit-Receipt-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      setIsFeeding(true);
      setTimeout(() => setIsFeeding(false), 420);
      showToast("Receipt PNG image downloaded! 🖼️");
    } catch {
      showToast("Could not export image. Try browser screenshot.");
    } finally {
      el.style.transform = prevTransform;
      setIsExportingImage(false);
    }
  };

  const paidCount = friends.filter((f) => f.paid).length;

  const ticketTransform =
    tiltAllowed && tilt.active && !isExportingImage
      ? `perspective(900px) rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg)`
      : undefined;

  return (
    <div
      className="sticky top-20 space-y-4 receipt-card"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Capturable Authentic Thermal Receipt Ticket */}
      <div
        ref={receiptCardRef}
        style={{
          transform: ticketTransform,
          transition: tilt.active ? "transform 90ms ease-out" : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
        }}
        className={`bg-[#fffdf9] dark:bg-[#15171c] rounded-t-xl border-t-2 border-x-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard relative font-mono text-[#1c1917] dark:text-[#f5f2eb] overflow-hidden receipt-tear-bottom pb-8 ${
          isFeeding && !isExportingImage ? "animate-receipt-feed" : ""
        }`}
      >
        {tiltAllowed && tilt.active && !isExportingImage && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background: `radial-gradient(circle at ${tilt.sheenX}% ${tilt.sheenY}%, rgba(255,255,255,0.22), transparent 58%)`
            }}
          />
        )}
        {/* Ticket Header & Register Metadata */}
        <div className="p-5 pb-3 text-center border-b border-dashed border-[#dcd4c5] dark:border-white/10">
          <div className="flex items-center justify-between text-[10px] text-[#756f68] dark:text-[#a39cae] uppercase tracking-wider mb-2">
            <span>REG #04</span>
            <span className="flex items-center gap-1">
              <Clock className="w-2.5 h-2.5" />
              {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span>TABLE 07</span>
          </div>

          <div className="inline-block px-3 py-1 bg-[#1c1917] text-white dark:bg-[#f5f2eb] dark:text-[#0f1115] text-xs font-black uppercase tracking-widest rounded-sm mb-1">
            QUICKSPLIT CHECKOUT
          </div>
          <div className="text-[10px] text-[#756f68] dark:text-[#a39cae] tracking-tight">
            HIGH-PRECISION BILL SPLIT VOUCHER
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Main Key Figures Callout */}
          <div className="bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-white/10 rounded-xl p-4 text-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#756f68] dark:text-[#a39cae] block mb-1">
              {showTotalCallout ? "Total Check" : "Amount Each Pays"}
            </span>
            <div className="text-3xl sm:text-4xl font-black font-mono text-[#e05332] dark:text-[#f97316] tracking-tight">
              {formatCurrency(showTotalCallout ? activeSplit.total : activeSplit.perPerson, currency)}
            </div>
            <div className="text-[11px] font-medium text-[#756f68] dark:text-[#a39cae] mt-1">
              {isItemized ? (
                <span>Includes prorated discounts, tax &amp; tip</span>
              ) : splitMode === "shares" ? (
                <span>Weighted by shares ({activeSplit.totalWeight || 0}x total)</span>
              ) : splitMode === "percent" ? (
                <span>Split by percentage ({activeSplit.percentSum || 0}% assigned)</span>
              ) : splitMode === "exact" ? (
                <span>Exact amount overrides + prorated tax/tip</span>
              ) : friends.length === 0 ? (
                <span>Add members to split this bill</span>
              ) : (
                <span>
                  Split evenly between {friends.length} {friends.length === 1 ? "person" : "people"}
                  {activeSplit.isRounded && (
                    <span className="ml-1 text-[#d97706] font-bold">(Rounded up)</span>
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Itemized Order Breakdown */}
          {isItemized && items.length > 0 && (
            <div className="space-y-2 border-b border-dashed border-[#dcd4c5] dark:border-white/10 pb-4">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-[#756f68]">
                <span>ITEMS / DISHES</span>
                <span>AMOUNT</span>
              </div>
              <div className="space-y-1.5 text-xs">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start gap-2">
                    <div className="truncate">
                      <span className="font-bold">{item.name || "Untitled Item"}</span>
                      <div className="text-[10px] text-[#756f68] flex gap-1">
                        Shared by {item.sharedBy?.length || 0}
                      </div>
                    </div>
                    <span className="font-bold whitespace-nowrap">
                      {formatCurrency(parseFloat(item.price) || 0, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Financial Calculation Breakdown Table */}
          <div className="space-y-2 text-xs border-b border-dashed border-[#dcd4c5] dark:border-white/10 pb-4">
            <div className="flex justify-between">
              <span className="text-[#756f68] dark:text-[#a39cae]">Subtotal</span>
              <span className="font-bold">{formatCurrency(activeSplit.bill, currency)}</span>
            </div>

            {activeSplit.discountAmount > 0 && (
              <div className="flex justify-between text-[#0d9488]">
                <span>Discount Voucher</span>
                <span className="font-bold">-{formatCurrency(activeSplit.discountAmount, currency)}</span>
              </div>
            )}

            {activeSplit.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#756f68] dark:text-[#a39cae]">Sales Tax / GST ({activeSplit.taxPercent}%)</span>
                <span className="font-bold">+{formatCurrency(activeSplit.taxAmount, currency)}</span>
              </div>
            )}

            <div className="flex justify-between">
              <span className="text-[#756f68] dark:text-[#a39cae]">
                Tip ({formatTip(activeSplit.tipPercent)}
                {activeSplit.discountAmount > 0 && activeSplit.tipBasis === "pre-discount"
                  ? " · pre-disc"
                  : ""}
                )
              </span>
              <span className="font-bold">+{formatCurrency(activeSplit.tipAmount, currency)}</span>
            </div>

            {activeSplit.isRounded && activeSplit.roundingDifference > 0 && (
              <div className="flex justify-between text-[#d97706] text-[11px]">
                <span>Round-Up Tip Bonus</span>
                <span>+{formatCurrency(activeSplit.roundingDifference, currency)}</span>
              </div>
            )}

            <div className="flex justify-between pt-2 border-t border-[#ded8cb] dark:border-white/10 text-sm font-black">
              <span>TOTAL CHECK</span>
              <span className="text-[#e05332] dark:text-[#f97316]">
                {formatCurrency(activeSplit.total, currency)}
              </span>
            </div>
          </div>

          {/* Group Members & Paid Status */}
          <div className="space-y-2.5">
            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-[#756f68]">
              <span>MEMBER SHARES</span>
              <span>
                {paidCount} of {friends.length} PAID
              </span>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {breakdownList.length === 0 ? (
                <div className="text-[11px] text-[#756f68] dark:text-[#a39cae] text-center py-3 border border-dashed border-[#ded8cb] dark:border-white/10 rounded-lg">
                  No members added yet
                </div>
              ) : (
              breakdownList.map((member) => (
                <div
                  key={member.id}
                  onClick={() => toggleFriendPaid(member.id)}
                  className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                    member.paid
                      ? "bg-[#0d9488]/10 border-[#0d9488]/30 text-[#0d9488]"
                      : "bg-[#f5f2eb]/60 dark:bg-white/5 border-[#ded8cb] dark:border-white/10 hover:border-[#e05332]"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: member.color }}
                    />
                    <span className="font-bold truncate">{member.name}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-bold">
                      {formatCurrency(member.totalShare || 0, currency)}
                    </span>
                    <span
                      className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                        member.paid
                          ? "bg-[#0d9488] text-white"
                          : "bg-[#756f68]/20 text-[#756f68]"
                      }`}
                    >
                      {member.paid ? "PAID" : "DUE"}
                    </span>
                  </div>
                </div>
              ))
              )}
            </div>
          </div>

          {/* Stylized Deterministic Barcode Graphic */}
          <div className="pt-2 text-center border-t border-dashed border-[#dcd4c5] dark:border-white/10">
            <div className="flex items-center justify-center gap-1 h-8 opacity-75">
              {BARCODE_WEIGHTS.map((w, i) => (
                <div
                  key={i}
                  style={{ width: `${w * 1.5}px` }}
                  className="h-full bg-[#1c1917] dark:bg-[#f5f2eb]"
                />
              ))}
            </div>
            <div className="text-[9px] font-mono tracking-widest text-[#756f68] mt-1 uppercase">
              * {voucherSerial} *
            </div>
          </div>
        </div>
      </div>

      {/* Tactile Action Buttons Deck */}
      <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-3 shadow-hard space-y-2 no-print">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onCopy}
            className="py-2.5 px-3 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Receipt
          </button>
          <button
            onClick={onShare}
            className="py-2.5 px-3 rounded-lg bg-[#ffffff] hover:bg-[#f5f2eb] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Share2 className="w-3.5 h-3.5 text-[#e05332]" />
            Share Web
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-1">
          <button
            onClick={onSave}
            className="py-2 px-1 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[11px] font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-1 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            title="Save to local archive (Shortcut: S)"
          >
            <BookmarkPlus className="w-3 h-3 text-[#d97706]" />
            Save
          </button>
          <button
            onClick={handleDownloadImage}
            disabled={isExportingImage}
            className="py-2 px-1 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[11px] font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-1 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            title="Download PNG image card"
          >
            <Download className="w-3 h-3 text-[#e05332]" />
            PNG
          </button>
          <button
            onClick={onExportCSV}
            className="py-2 px-1 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[11px] font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-1 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            title="Export CSV spreadsheet"
          >
            <FileSpreadsheet className="w-3 h-3 text-[#0d9488]" />
            CSV
          </button>
          <button
            onClick={onPrint}
            className="py-2 px-1 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[11px] font-mono font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer flex items-center justify-center gap-1 shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            title="Print or save as PDF"
          >
            <Printer className="w-3 h-3 text-[#756f68]" />
            PDF
          </button>
        </div>

        <div className="pt-1 flex gap-2">
          <button
            onClick={onOpenSettlement}
            className="flex-1 py-2 px-3 rounded-md bg-[#0d9488]/10 hover:bg-[#0d9488]/20 text-[#0d9488] border-2 border-[#0d9488]/40 text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Handshake className="w-3.5 h-3.5" />
            Settle Balances
          </button>
          {currency === "INR" && (
            <button
              onClick={onOpenQR}
              className="py-2 px-3 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1"
              title="UPI Payment QR"
              aria-label="Open UPI Payment QR"
            >
              <QrCode className="w-3.5 h-3.5 text-[#e05332]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
