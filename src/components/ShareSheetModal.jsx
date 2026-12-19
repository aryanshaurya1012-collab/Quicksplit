import React, { useState, useEffect, useMemo } from "react";
import QRCode from "qrcode";
import {
  X,
  QrCode,
  Copy,
  Share2,
  AlertTriangle,
  Check,
  ShieldCheck,
  FileText
} from "lucide-react";

const QR_WARN_LENGTH = 2200;
const QR_HARD_LIMIT = 2750;

export default function ShareSheetModal({
  isOpen,
  onClose,
  url = "",
  title = "QuickSplit Check",
  subtitle = "",
  summaryText = "",
  kind = "check",
  showToast,
  playTick
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const metrics = useMemo(() => {
    const charLen = url.length;
    const bytes = typeof TextEncoder !== "undefined" ? new TextEncoder().encode(url).length : charLen;
    return {
      charLen,
      bytes,
      isDense: charLen > QR_WARN_LENGTH,
      tooLargeForQr: charLen > QR_HARD_LIMIT
    };
  }, [url]);

  useEffect(() => {
    if (!isOpen) {
      setCopiedLink(false);
      return;
    }
    if (!url || metrics.tooLargeForQr) {
      setQrDataUrl("");
      setQrFailed(false);
      return;
    }

    let isMounted = true;
    setQrFailed(false);

    QRCode.toDataURL(url, {
      width: 230,
      margin: 2,
      errorCorrectionLevel: metrics.isDense ? "L" : "M",
      color: {
        dark: "#1c1917",
        light: "#ffffff"
      }
    })
      .then((dataUrl) => {
        if (isMounted) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (isMounted) {
          setQrDataUrl("");
          setQrFailed(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, url, metrics.isDense, metrics.tooLargeForQr]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    if (!url) return;
    playTick?.();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast?.(
        kind === "tab"
          ? "Shareable Trip Tab link copied!"
          : "Shareable split link copied!"
      );
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast?.("Could not access clipboard");
    }
  };

  const handleCopySummary = async () => {
    if (!summaryText) return;
    playTick?.();
    try {
      await navigator.clipboard.writeText(summaryText);
      showToast?.("Text summary copied for chat!");
    } catch {
      showToast?.("Could not access clipboard");
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare || !url) return;
    playTick?.();
    try {
      await navigator.share({
        title: `QuickSplit Pro — ${title}`,
        text: summaryText || `Open "${title}" in QuickSplit Pro`,
        url
      });
      showToast?.("Shared via device sheet!");
    } catch (err) {
      if (err?.name !== "AbortError") {
        handleCopyLink();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Table-Side Share Sheet"
    >
      <div className="bg-[#f5f2eb] dark:bg-[#15171c] w-full max-w-md rounded-2xl border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg overflow-hidden font-sans">
        {/* Header */}
        <div className="px-5 py-4 bg-[#ebe6dc] dark:bg-[#1d2027] border-b-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#e05332] text-white border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center shrink-0 shadow-hard-sm">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base font-heading text-[#1c1917] dark:text-white truncate">
                Table-Side Share
              </h3>
              <p className="text-[11px] font-mono text-[#756f68] dark:text-[#a39cae] truncate">
                {subtitle || title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="p-1.5 rounded-md bg-white dark:bg-[#242832] border border-[#1c1917] dark:border-[#2e323b] text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-center">
          {(metrics.isDense || qrFailed) && (
            <div className="p-3 rounded-xl bg-[#d97706]/10 border border-[#d97706]/50 text-left flex items-start gap-2 text-xs font-mono text-[#b45309] dark:text-[#fbbf24]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {metrics.tooLargeForQr || qrFailed
                  ? `This ${kind === "tab" ? "tab" : "bill"} link (${metrics.charLen.toLocaleString()} chars) exceeds reliable QR density. Use Copy Link below — all bills are preserved cleanly.`
                  : `Dense URL (${metrics.charLen.toLocaleString()} chars). If scanning across the table is tricky, tap Copy Link below.`}
              </span>
            </div>
          )}

          {/* Scan-to-Join QR Code */}
          {!metrics.tooLargeForQr && !qrFailed && (
            <div className="inline-flex flex-col items-center">
              <div className="bg-white p-3 rounded-xl border-2 border-[#1c1917] shadow-hard-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Scan to open this split"
                    className="w-48 h-48 mx-auto rounded"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-xs font-mono text-[#756f68]">
                    Generating offline QR...
                  </div>
                )}
              </div>
              <span className="mt-2 text-[11px] font-mono text-[#57534e] dark:text-[#9ca3af] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0d9488]" />
                Scan with any phone camera to load this {kind === "tab" ? "Trip Tab" : "check"}
              </span>
            </div>
          )}

          {/* Payload Size & Compression Badge */}
          <div className="flex items-center justify-center gap-2 flex-wrap font-mono text-[10px]">
            <span className="px-2 py-0.5 rounded bg-[#ebe6dc] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[#57534e] dark:text-[#a39cae] font-bold">
              {metrics.charLen.toLocaleString()} chars ({metrics.bytes.toLocaleString()} B)
            </span>
            <span className="px-2 py-0.5 rounded bg-[#0d9488]/10 border border-[#0d9488]/30 text-[#0d9488] font-bold">
              Zero-Server URL Hash
            </span>
          </div>

          {/* URL Read-only Preview */}
          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b]">
            <input
              type="text"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              aria-label="Shareable URL"
              className="flex-1 min-w-0 bg-transparent text-[11px] font-mono text-[#57534e] dark:text-[#a39cae] focus:outline-none truncate"
            />
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 font-mono">
            <div className={`grid gap-2 ${canNativeShare ? "grid-cols-2" : "grid-cols-1"}`}>
              <button
                type="button"
                onClick={handleCopyLink}
                className="py-2.5 px-3 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? "Copied Link!" : "Copy Link"}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="py-2.5 px-3 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Native Share
                </button>
              )}
            </div>

            {summaryText && (
              <button
                type="button"
                onClick={handleCopySummary}
                className="w-full py-2 px-3 rounded-lg bg-white hover:bg-[#ebe6dc] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-[#0d9488]" />
                Copy Text Summary for Chat
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
