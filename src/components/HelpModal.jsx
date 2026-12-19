import React from "react";
import { X, Keyboard, ShieldCheck, Calculator, HelpCircle } from "lucide-react";

const SHORTCUTS = [
  { key: "1 - 5", desc: "Switch view tabs (incl. 05 Tabs)" },
  { key: "M", desc: "Toggle Equal / Itemized mode" },
  { key: "C", desc: "Copy receipt summary" },
  { key: "S", desc: "Save to local history" },
  { key: "T", desc: "Toggle Dark / Light mode" },
  { key: "R", desc: "Reset active workspace" },
  { key: "?", desc: "Open Help & Shortcuts" }
];

export default function HelpModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-[#ffffff] dark:bg-[#15171c] w-full max-w-xl rounded-xl p-6 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg relative max-h-[90vh] overflow-y-auto font-sans">
        <button
          onClick={onClose}
          aria-label="Close help dialog"
          className="absolute top-4 right-4 p-1.5 rounded-md bg-[#f5f2eb] dark:bg-[#1e2129] border border-[#ded8cb] dark:border-[#2e323b] text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-lg bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30 flex items-center justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-lg font-heading text-[#1c1917] dark:text-white">
              QuickSplit Pro Reference
            </h3>
            <p className="text-xs font-mono text-[#756f68] dark:text-[#a39cae]">
              High-precision expense suite with zero server telemetry.
            </p>
          </div>
        </div>

        <div className="space-y-6 pt-2 text-xs">
          <div>
            <h4 className="font-mono font-bold uppercase tracking-wider text-[#756f68] mb-2.5 flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#e05332]" />
              Keyboard Shortcuts
            </h4>
            <div className="grid grid-cols-2 gap-2 font-mono">
              {SHORTCUTS.map((item) => (
                <div
                  key={item.key}
                  className="p-2 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b] flex items-center justify-between"
                >
                  <span className="font-bold text-[#e05332] dark:text-[#f97316]">[{item.key}]</span>
                  <span className="font-sans text-[#1c1917] dark:text-[#f5f2eb]">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-mono font-bold uppercase tracking-wider text-[#756f68] mb-2.5 flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-[#0d9488]" />
              Calculation Logic
            </h4>
            <div className="space-y-2 text-[#645f57] dark:text-[#a39cae] leading-relaxed font-sans">
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="font-bold text-[#1c1917] dark:text-white block mb-0.5">
                  Exact Cent Reconciliation
                </span>
                When Round-Up is disabled, largest-remainder cent allocation guarantees individual shares sum to the exact check total without rounding drift.
              </div>
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="font-bold text-[#1c1917] dark:text-white block mb-0.5">
                  Round-Up Ceiling Policy
                </span>
                When Round-Up is enabled, per-person shares ceiling up to the nearest whole integer. Excess fractional difference is credited directly to the server&apos;s tip bonus.
              </div>
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="font-bold text-[#1c1917] dark:text-white block mb-0.5">
                  Optimal Debt Minimization
                </span>
                The Settlement tab runs a greedy debt matching algorithm that computes the absolute fewest direct transfers between participants.
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-mono font-bold uppercase tracking-wider text-[#756f68] mb-2.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0d9488]" />
              100% Offline &amp; Private
            </h4>
            <p className="text-[#645f57] dark:text-[#a39cae] font-sans leading-relaxed">
              QuickSplit Pro operates entirely inside your local browser runtime. All calculations, state storage, QR generation, deep-link compression, and image rendering are performed client-side with zero telemetry or network calls.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#ded8cb] dark:border-white/10 text-center">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white font-mono font-bold text-xs border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
