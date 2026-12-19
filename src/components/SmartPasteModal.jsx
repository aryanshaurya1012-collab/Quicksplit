import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  X,
  ClipboardPaste,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  Receipt,
  ShieldCheck,
  Loader2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { parseReceiptDetails } from "../utils/parser";
import { formatCurrency } from "../utils/currency";
import { preprocessReceiptImage } from "../utils/ocrPreprocess";
import { recognizeReceiptImage, terminateOcrWorker } from "../utils/ocr";

const SAMPLE_RECEIPT_TEXT = `2x Woodfired Pizza @ 225 = 450
2x Craft IPA @ 150
Butter Naan  2  60.00  120.00
Packaging Charges 15
Delivery Fee 45
Promo Discount -50
CGST 2.5% 18.75
SGST 2.5% 18.75
Grand Total 917.50`;

export default function SmartPasteModal({
  isOpen,
  onClose,
  onImportItems,
  onImportReceipt,
  friends,
  currency,
  showToast,
  playTick,
}) {
  const [activeTab, setActiveTab] = useState("paste"); // "paste" | "scan"
  const [rawText, setRawText] = useState("");
  const [applyTax, setApplyTax] = useState(true);
  const [applyDiscount, setApplyDiscount] = useState(true);
  const [includeFees, setIncludeFees] = useState(true);

  // Photo OCR states
  const [selectedFile, setSelectedFile] = useState(null);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [highContrast, setHighContrast] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [ocrStatus, setOcrStatus] = useState("idle"); // "idle" | "preprocessing" | "running" | "done" | "error"
  const [ocrProgress, setOcrProgress] = useState({ label: "", progress: 0 });
  const [ocrConfidence, setOcrConfidence] = useState(null);
  const [ocrError, setOcrError] = useState("");

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  const parsedDetails = useMemo(
    () => parseReceiptDetails(rawText, friends),
    [rawText, friends]
  );

  const {
    items: parsedItems,
    fees: detectedFees,
    taxAmount,
    taxPercent,
    taxBreakdown,
    discountAmount,
    detectedTotal,
    reconciliation,
  } = parsedDetails;

  const cancelOngoingScan = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    terminateOcrWorker();
  }, []);

  // Clean up worker / ongoing scans on modal close or unmount
  useEffect(() => {
    if (!isOpen) {
      cancelOngoingScan();
      setOcrStatus((prev) => (prev === "preprocessing" || prev === "running" ? "idle" : prev));
    }
    return () => {
      cancelOngoingScan();
    };
  }, [isOpen, cancelOngoingScan]);

  const runOcrOnFile = useCallback(
    async (file, useHighContrast) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setOcrError("Please choose an image file (PNG, JPG, or WebP).");
        setOcrStatus("error");
        return;
      }

      cancelOngoingScan();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setSelectedFile(file);
      setOcrError("");
      setOcrConfidence(null);
      setOcrStatus("preprocessing");
      setOcrProgress({ label: "Enhancing Thermal Contrast", progress: 0.08 });

      try {
        const { ocrDataUrl, thumbnailUrl: thumb } = await preprocessReceiptImage(file, {
          highContrast: useHighContrast,
        });
        if (controller.signal.aborted) return;

        setThumbnailUrl(thumb);
        setOcrStatus("running");

        const result = await recognizeReceiptImage(ocrDataUrl, {
          signal: controller.signal,
          onProgress: (info) => {
            if (!controller.signal.aborted) {
              setOcrProgress({
                label: info.label || "Reading Receipt",
                progress: info.progress ?? 0.25,
              });
            }
          },
        });

        if (controller.signal.aborted) return;

        const cleanedText = (result.text || "").trim();
        setRawText(cleanedText);
        setOcrConfidence(Math.round(result.confidence || 0));
        setOcrStatus("done");
        setOcrProgress({ label: "Parsing Items", progress: 1 });
        playTick?.();

        if (!cleanedText) {
          setOcrError("No readable text found. Try toggling High-Contrast Thermal Mode or pasting text manually.");
        } else {
          showToast?.("Receipt scanned locally on your device!");
        }
      } catch (err) {
        if (err?.name === "AbortError" || controller.signal.aborted) {
          setOcrStatus("idle");
          setOcrProgress({ label: "", progress: 0 });
          return;
        }
        setOcrStatus("error");
        setOcrError(err?.message || "Failed to read receipt image. Please check the photo clarity and try again.");
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [cancelOngoingScan, playTick, showToast]
  );

  // Re-run OCR automatically if user toggles High-Contrast Thermal Mode with a loaded image
  const handleToggleHighContrast = () => {
    const nextVal = !highContrast;
    setHighContrast(nextVal);
    playTick?.();
    if (selectedFile && ocrStatus !== "preprocessing" && ocrStatus !== "running") {
      runOcrOnFile(selectedFile, nextVal);
    }
  };

  // Clipboard image paste support (Ctrl+V / Cmd+V) across the modal when open on Scan tab
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleWindowPaste = (e) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      for (const item of clipboardItems) {
        if (item.type && item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            setActiveTab("scan");
            runOcrOnFile(blob, highContrast);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [isOpen, highContrast, runOcrOnFile]);

  if (!isOpen) return null;

  const isScanning = ocrStatus === "preprocessing" || ocrStatus === "running";

  const itemsToImport = [
    ...parsedItems,
    ...(includeFees ? detectedFees : []),
  ];

  // Live preview reconciliation reflects user's fee/tax/discount toggles too
  const effectiveFeesSum = includeFees ? reconciliation.feesSubtotal : 0;
  const effectiveDiscount = applyDiscount ? discountAmount : 0;
  const effectiveTax = applyTax ? taxAmount : 0;
  const effectivePreviewTotal = Math.max(
    0,
    Math.round((reconciliation.itemsSubtotal + effectiveFeesSum - effectiveDiscount + effectiveTax) * 100) / 100
  );
  const previewDelta =
    detectedTotal > 0 ? Math.round((effectivePreviewTotal - detectedTotal) * 100) / 100 : 0;
  const previewMatched = detectedTotal > 0 && Math.abs(previewDelta) <= 1;

  const handleImport = () => {
    if (itemsToImport.length === 0) {
      showToast?.("No valid item prices detected yet.");
      return;
    }

    const importHandler = onImportReceipt || onImportItems;
    importHandler?.(itemsToImport, {
      taxPercent: applyTax && taxPercent > 0 ? taxPercent : 0,
      discountAmount: applyDiscount && discountAmount > 0 ? discountAmount : 0,
      detectedTotal,
      source: activeTab === "scan" && selectedFile ? "ocr" : "paste",
    });

    playTick?.();
    onClose();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      runOcrOnFile(file, highContrast);
    }
  };

  const clearScanImage = () => {
    cancelOngoingScan();
    setSelectedFile(null);
    setThumbnailUrl("");
    setOcrStatus("idle");
    setOcrProgress({ label: "", progress: 0 });
    setOcrConfidence(null);
    setOcrError("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1c1917]/65 dark:bg-black/80 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Receipt Scanner and Smart Paste"
    >
      <div className="bg-[#f5f2eb] dark:bg-[#15171c] border-2 border-[#1c1917] dark:border-[#2e323b] rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-[6px_6px_0px_#1c1917] dark:shadow-[6px_6px_0px_#000] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b-2 border-[#1c1917] dark:border-[#2e323b] bg-[#ebe6dc] dark:bg-[#1d2027] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#e05332] text-white border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#1c1917]">
              {activeTab === "scan" ? <Camera className="w-5 h-5" /> : <ClipboardPaste className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-['Space_Grotesk'] font-bold text-lg text-[#1c1917] dark:text-[#f5f2eb] leading-tight truncate">
                Receipt Scanner &amp; Parser
              </h2>
              <p className="text-xs font-['Manrope'] text-[#57534e] dark:text-[#9ca3af] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0d9488] shrink-0" />
                100% On-Device OCR &amp; Math — Zero Server Uploads
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg border-2 border-[#1c1917] dark:border-[#2e323b] bg-white dark:bg-[#242832] text-[#1c1917] dark:text-[#f5f2eb] hover:bg-[#e05332] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 pb-2 bg-[#f5f2eb] dark:bg-[#15171c] border-b border-[#d6d0c4] dark:border-[#2e323b] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[#ebe6dc] dark:bg-[#1d2027] border-2 border-[#1c1917] dark:border-[#2e323b]">
            <button
              type="button"
              onClick={() => {
                setActiveTab("paste");
                playTick?.();
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-['Space_Grotesk'] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "paste"
                  ? "bg-[#1c1917] text-[#f5f2eb] dark:bg-[#e05332] dark:text-white shadow-sm"
                  : "text-[#57534e] dark:text-[#9ca3af] hover:text-[#1c1917] dark:hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Paste Text
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("scan");
                playTick?.();
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-['Space_Grotesk'] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "scan"
                  ? "bg-[#1c1917] text-[#f5f2eb] dark:bg-[#e05332] dark:text-white shadow-sm"
                  : "text-[#57534e] dark:text-[#9ca3af] hover:text-[#1c1917] dark:hover:text-white"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Scan Photo
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setRawText(SAMPLE_RECEIPT_TEXT);
              playTick?.();
            }}
            className="text-xs font-['Space_Mono'] font-bold text-[#0d9488] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load Demo Receipt
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Scan Photo Controls */}
          {activeTab === "scan" && (
            <div className="space-y-3">
              {/* Dropzone & Upload Controls */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-4 transition-all ${
                  isDragging
                    ? "border-[#e05332] bg-[#e05332]/10"
                    : "border-[#1c1917]/40 dark:border-[#4b5563] bg-white/70 dark:bg-[#1d2027]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) runOcrOnFile(file, highContrast);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) runOcrOnFile(file, highContrast);
                    e.target.value = "";
                  }}
                />

                {!selectedFile ? (
                  <div className="flex flex-col items-center text-center py-2 space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#ebe6dc] dark:bg-[#242832] border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center justify-center">
                      <Upload className="w-5 h-5 text-[#e05332]" />
                    </div>
                    <div>
                      <p className="font-['Space_Grotesk'] font-bold text-sm text-[#1c1917] dark:text-[#f5f2eb]">
                        Drop receipt photo, paste screenshot (Ctrl+V), or browse
                      </p>
                      <p className="text-xs font-['Manrope'] text-[#57534e] dark:text-[#9ca3af] mt-0.5">
                        Supports thermal paper receipts, Swiggy/Zomato/UberEats screenshots (PNG, JPG, WebP)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-lg text-xs font-['Space_Grotesk'] font-bold bg-[#1c1917] text-[#f5f2eb] dark:bg-[#f5f2eb] dark:text-[#1c1917] border-2 border-[#1c1917] hover:bg-[#e05332] hover:text-white hover:border-[#e05332] transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload Image
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-lg text-xs font-['Space_Grotesk'] font-bold bg-white dark:bg-[#242832] text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] hover:border-[#0d9488] transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#0d9488]" />
                        Take Photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    {thumbnailUrl && (
                      <img
                        src={thumbnailUrl}
                        alt="Receipt thumbnail preview"
                        className="w-16 h-20 object-cover rounded-lg border-2 border-[#1c1917] dark:border-[#2e323b] shrink-0 bg-white"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-['Space_Mono'] text-xs font-bold text-[#1c1917] dark:text-[#f5f2eb] truncate">
                          {selectedFile.name || "Clipboard Screenshot"}
                        </p>
                        {ocrConfidence !== null && ocrStatus === "done" && (
                          <span className="px-2 py-0.5 rounded bg-[#0d9488]/15 text-[#0d9488] font-['Space_Mono'] text-[11px] font-bold shrink-0">
                            {ocrConfidence}% conf
                          </span>
                        )}
                      </div>

                      {isScanning ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-['Space_Mono'] text-[#57534e] dark:text-[#9ca3af]">
                            <span className="flex items-center gap-1.5">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e05332]" />
                              {ocrProgress.label || "Reading Receipt"}
                            </span>
                            <span>{Math.round((ocrProgress.progress || 0) * 100)}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#ebe6dc] dark:bg-[#2a2e39] overflow-hidden border border-[#1c1917]/20">
                            <div
                              className="h-full bg-[#e05332] transition-all duration-200"
                              style={{ width: `${Math.max(8, Math.round((ocrProgress.progress || 0) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-md text-[11px] font-['Space_Grotesk'] font-bold border border-[#1c1917] dark:border-[#3e4452] bg-[#ebe6dc] dark:bg-[#242832] text-[#1c1917] dark:text-[#f5f2eb] hover:bg-[#e05332] hover:text-white transition-colors cursor-pointer"
                          >
                            Replace Photo
                          </button>
                          <button
                            type="button"
                            onClick={clearScanImage}
                            className="px-2.5 py-1 rounded-md text-[11px] font-['Space_Grotesk'] font-bold border border-[#1c1917]/30 dark:border-[#3e4452] text-[#57534e] dark:text-[#9ca3af] hover:text-[#e05332] flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    {isScanning && (
                      <button
                        type="button"
                        onClick={() => {
                          cancelOngoingScan();
                          setOcrStatus("idle");
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-['Space_Grotesk'] font-bold border-2 border-[#1c1917] bg-white text-[#e05332] hover:bg-[#e05332] hover:text-white transition-colors shrink-0 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* High-Contrast Thermal Mode Toggle */}
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#ebe6dc] dark:bg-[#1d2027] border border-[#1c1917]/20 dark:border-[#2e323b]">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#e05332] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-['Space_Grotesk'] font-bold text-[#1c1917] dark:text-[#f5f2eb]">
                      High-Contrast Thermal Mode
                    </p>
                    <p className="text-[11px] font-['Manrope'] text-[#57534e] dark:text-[#9ca3af] truncate">
                      Boosts faded paper receipts &amp; removes shadows before reading
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={highContrast}
                  onClick={handleToggleHighContrast}
                  className={`w-11 h-6 rounded-full border-2 border-[#1c1917] dark:border-[#3e4452] p-0.5 transition-colors shrink-0 cursor-pointer ${
                    highContrast ? "bg-[#0d9488]" : "bg-[#d6d0c4] dark:bg-[#2a2e39]"
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white border border-[#1c1917] transition-transform ${
                      highContrast ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {ocrError && (
                <div className="p-3 rounded-xl bg-[#e05332]/10 border border-[#e05332] text-xs font-['Manrope'] text-[#b91c1c] dark:text-[#fca5a5] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ocrError}</span>
                </div>
              )}
            </div>
          )}

          {/* Editable Receipt Textbox (shared so OCR edits update live preview!) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="smart-paste-textarea"
                className="text-xs font-['Space_Grotesk'] font-bold uppercase tracking-wider text-[#1c1917] dark:text-[#f5f2eb]"
              >
                {activeTab === "scan" ? "Extracted Receipt Text (Editable)" : "Receipt Text Input"}
              </label>
              {rawText && (
                <button
                  type="button"
                  onClick={() => setRawText("")}
                  className="text-[11px] font-['Space_Mono'] text-[#57534e] dark:text-[#9ca3af] hover:text-[#e05332] cursor-pointer"
                >
                  Clear Text
                </button>
              )}
            </div>
            <textarea
              id="smart-paste-textarea"
              rows={activeTab === "scan" ? 5 : 6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                activeTab === "scan"
                  ? "Scanned receipt lines will appear here — fix any misread digit and watch totals update live..."
                  : "Paste itemized receipt lines here, e.g.:\n2x Margherita Pizza 450\nGarlic Bread 180\nCGST 2.5% 15.75\nSGST 2.5% 15.75\nGrand Total 661.50"
              }
              className="w-full rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] bg-white dark:bg-[#0f1115] text-[#1c1917] dark:text-[#f5f2eb] p-3 font-['Space_Mono'] text-xs leading-relaxed focus:outline-none focus:border-[#e05332]"
            />
          </div>

          {/* Total Cross-Check Reconciliation Banner */}
          {detectedTotal > 0 && (
            <div
              className={`p-3.5 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                previewMatched
                  ? "bg-[#0d9488]/10 border-[#0d9488] text-[#0f766e] dark:text-[#5eead4]"
                  : "bg-[#e05332]/10 border-[#e05332] text-[#9a3412] dark:text-[#fdba74]"
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5">
                {previewMatched ? (
                  <CheckCircle2 className="w-5 h-5 text-[#0d9488] shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#e05332] shrink-0" />
                )}
                <div className="text-xs font-['Manrope']">
                  <p className="font-['Space_Grotesk'] font-bold tracking-wide uppercase">
                    {previewMatched
                      ? "TOTAL VERIFIED — Matches printed receipt"
                      : `CHECK TOTAL — Parsed sum differs from printed total by ${formatCurrency(Math.abs(previewDelta), currency)}`}
                  </p>
                  <p className="font-['Space_Mono'] text-[11px] opacity-85 mt-0.5">
                    Parsed: {formatCurrency(effectivePreviewTotal, currency)} • Printed:{" "}
                    {formatCurrency(detectedTotal, currency)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Optional Tax, Fee & Discount Controls */}
          {(taxAmount > 0 || discountAmount > 0 || detectedFees.length > 0) && (
            <div className="p-3.5 rounded-xl bg-[#ebe6dc] dark:bg-[#1d2027] border-2 border-[#1c1917]/20 dark:border-[#2e323b] space-y-2">
              <p className="text-[11px] font-['Space_Grotesk'] font-bold uppercase tracking-wider text-[#57534e] dark:text-[#9ca3af]">
                Detected Receipt Adjustments
              </p>
              <div className="flex flex-wrap gap-2">
                {taxAmount > 0 && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1c1917] dark:border-[#3e4452] bg-white dark:bg-[#242832] text-xs font-['Space_Mono'] text-[#1c1917] dark:text-[#f5f2eb] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyTax}
                      onChange={(e) => setApplyTax(e.target.checked)}
                      className="accent-[#0d9488]"
                    />
                    <span>
                      Apply Tax ({taxPercent}% = {formatCurrency(taxAmount, currency)}
                      {taxBreakdown.cgst > 0 && taxBreakdown.sgst > 0 ? " CGST+SGST" : ""})
                    </span>
                  </label>
                )}

                {discountAmount > 0 && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1c1917] dark:border-[#3e4452] bg-white dark:bg-[#242832] text-xs font-['Space_Mono'] text-[#1c1917] dark:text-[#f5f2eb] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyDiscount}
                      onChange={(e) => setApplyDiscount(e.target.checked)}
                      className="accent-[#0d9488]"
                    />
                    <span>Apply Discount (-{formatCurrency(discountAmount, currency)})</span>
                  </label>
                )}

                {detectedFees.length > 0 && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1c1917] dark:border-[#3e4452] bg-white dark:bg-[#242832] text-xs font-['Space_Mono'] text-[#1c1917] dark:text-[#f5f2eb] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeFees}
                      onChange={(e) => setIncludeFees(e.target.checked)}
                      className="accent-[#e05332]"
                    />
                    <span>
                      Include {detectedFees.length} Shared{" "}
                      {detectedFees.length === 1 ? "Fee" : "Fees"} (
                      {formatCurrency(reconciliation.feesSubtotal, currency)})
                    </span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Parsed Line-Item Live Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-['Space_Grotesk'] font-bold uppercase tracking-wider text-[#1c1917] dark:text-[#f5f2eb] flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-[#e05332]" />
                Detected Line Items ({itemsToImport.length})
              </span>
              {itemsToImport.length > 0 && (
                <span className="text-xs font-['Space_Mono'] font-bold text-[#1c1917] dark:text-[#f5f2eb]">
                  Items + Fees: {formatCurrency(reconciliation.itemsSubtotal + effectiveFeesSum, currency)}
                </span>
              )}
            </div>

            {itemsToImport.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[#1c1917]/30 dark:border-[#2e323b] text-center text-xs font-['Manrope'] text-[#57534e] dark:text-[#9ca3af]">
                {isScanning
                  ? "Scanning receipt locally in browser..."
                  : "Paste text or scan a receipt photo above to preview parsed dishes, taxes, and totals."}
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] bg-white dark:bg-[#0f1115] divide-y divide-[#ebe6dc] dark:divide-[#242832]">
                {itemsToImport.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-['Manrope'] font-semibold text-[#1c1917] dark:text-[#f5f2eb] truncate">
                        {item.name}
                      </span>
                      {item.isFee && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ebe6dc] dark:bg-[#242832] font-['Space_Mono'] text-[10px] text-[#57534e] dark:text-[#9ca3af] uppercase">
                          Fee
                        </span>
                      )}
                    </div>
                    <span className="font-['Space_Mono'] font-bold text-[#1c1917] dark:text-[#f5f2eb] shrink-0">
                      {formatCurrency(Number(item.price) || 0, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t-2 border-[#1c1917] dark:border-[#2e323b] bg-[#ebe6dc] dark:bg-[#1d2027] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-['Space_Grotesk'] font-bold border-2 border-[#1c1917] dark:border-[#2e323b] bg-white dark:bg-[#242832] text-[#1c1917] dark:text-[#f5f2eb] hover:bg-[#d6d0c4] dark:hover:bg-[#2e323b] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={itemsToImport.length === 0 || isScanning}
            onClick={handleImport}
            className="px-5 py-2 rounded-xl text-xs font-['Space_Grotesk'] font-bold border-2 border-[#1c1917] dark:border-[#2e323b] bg-[#e05332] text-white shadow-[3px_3px_0px_#1c1917] hover:translate-y-[-1px] disabled:opacity-45 disabled:pointer-events-none transition-all cursor-pointer"
          >
            Import {itemsToImport.length} {itemsToImport.length === 1 ? "Item" : "Items"} to Check
          </button>
        </div>
      </div>
    </div>
  );
}
