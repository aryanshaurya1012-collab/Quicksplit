import React, { useState, useMemo } from "react";
import {
  Layers,
  Plus,
  Trash2,
  Copy,
  Share2,
  Download,
  CheckCircle2,
  ArrowRight,
  QrCode,
  RotateCcw,
  UserPlus,
  Sparkles,
  Receipt,
  Calendar,
  Upload,
  Wallet,
  MessageSquare,
  X
} from "lucide-react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../constants/index.js";
import { formatCurrency } from "../utils/currency.js";
import { buildPaymentNudgeText, getMemberUpiId } from "../utils/upi.js";
import {
  TAB_CATEGORIES,
  aggregateTabBalances,
  buildTabWhatsAppSummary,
  exportTabToCSV
} from "../utils/tabs.js";

export default function TabsView({
  tabs,
  activeTab,
  setActiveTabId,
  onCreateTab,
  onLoadDemoTab,
  onDeleteTab,
  onAddMember,
  onUpdateMemberUpi,
  onRemoveBill,
  onRecordPayment,
  onUndoPayment,
  onLoadBillIntoCalc,
  onShareTab,
  onOpenQRForAmount,
  currentFriends,
  defaultCurrency,
  showToast,
  playTick
}) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTabName, setNewTabName] = useState("");
  const [newTabCategory, setNewTabCategory] = useState("Travel");
  const [newTabCurrency, setNewTabCurrency] = useState(defaultCurrency || DEFAULT_CURRENCY);
  const [newMembersInput, setNewMembersInput] = useState("");
  const [newSingleMember, setNewSingleMember] = useState("");
  const [editingMemberUpiId, setEditingMemberUpiId] = useState(null);
  const [memberUpiDraft, setMemberUpiDraft] = useState("");

  const summary = useMemo(() => aggregateTabBalances(activeTab), [activeTab]);
  const tabCurrency = activeTab?.currency || DEFAULT_CURRENCY;

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const parsedMembers = newMembersInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name }));

    const members = parsedMembers.length > 0 ? parsedMembers : currentFriends;
    const created = onCreateTab({
      name: newTabName.trim() || "New Group Tab",
      category: newTabCategory,
      currency: newTabCurrency,
      members
    });

    playTick?.();
    setNewTabName("");
    setNewMembersInput("");
    setShowCreateForm(false);
    showToast(`Created tab "${created.name}" ✨`);
  };

  const handleAddSingleMember = (e) => {
    e.preventDefault();
    if (!activeTab || !newSingleMember.trim()) return;
    playTick?.();
    onAddMember(activeTab.id, newSingleMember.trim());
    showToast(`Added ${newSingleMember.trim()} to ${activeTab.name}`);
    setNewSingleMember("");
  };

  const handleCopySummary = () => {
    if (!activeTab) return;
    playTick?.();
    navigator.clipboard.writeText(buildTabWhatsAppSummary(activeTab, summary));
    showToast("Trip summary copied for WhatsApp / Slack! ✨");
  };

  const handleExportCSV = () => {
    if (!activeTab) return;
    playTick?.();
    exportTabToCSV(activeTab, summary);
    showToast("Tab ledger CSV exported! 📊");
  };

  return (
    <div className="space-y-6">
      {/* Top Tab Switcher & Creator Bar */}
      <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 sm:p-6 shadow-hard space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#e05332] dark:text-[#f97316] block mb-1">
              Multi-Bill Group Ledger
            </span>
            <h2 className="text-2xl sm:text-3xl font-black font-heading tracking-tight">
              Trip &amp; Flatmate Tabs
            </h2>
            <p className="text-xs text-[#756f68] dark:text-[#a39cae] mt-1">
              Combine multiple bills across a trip or shared house and settle everything with the fewest transfers.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {tabs.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  playTick?.();
                  const demo = onLoadDemoTab();
                  showToast(`Loaded demo trip "${demo.name}" ✨`);
                }}
                className="px-3 py-2 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Demo Trip (Goa Weekend)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTick?.();
                setShowCreateForm(!showCreateForm);
              }}
              className="px-3 py-2 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreateForm ? "Cancel" : "New Tab"}
            </button>
          </div>
        </div>

        {/* Inline Tab Creator Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="p-4 rounded-xl bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] space-y-3 font-mono"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                placeholder="Tab name (e.g. Goa Weekend, Flat 4B — Dec)"
                value={newTabName}
                onChange={(e) => setNewTabName(e.target.value)}
                className="sm:col-span-6 px-3 py-2 text-xs font-bold rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
              />
              <select
                value={newTabCategory}
                onChange={(e) => setNewTabCategory(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-xs font-bold rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none"
              >
                {TAB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={newTabCurrency}
                onChange={(e) => setNewTabCurrency(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-xs font-bold rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                placeholder="Members comma-separated (leave blank to copy current crew)"
                value={newMembersInput}
                onChange={(e) => setNewMembersInput(e.target.value)}
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#181a20] border-2 border-[#1c1917] dark:border-[#2e323b] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer"
              >
                Create Tab
              </button>
            </div>
          </form>
        )}

        {/* Active Tabs Pills */}
        {tabs.length > 0 && (
          <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-[#ded8cb] dark:border-white/10">
            {tabs.map((tab) => {
              const isSelected = activeTab?.id === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playTick?.();
                    setActiveTabId(tab.id);
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#1c1917] text-white dark:bg-[#f5f2eb] dark:text-[#1c1917] shadow-hard-sm"
                      : "bg-[#f5f2eb] dark:bg-[#1e2129] text-[#1c1917] dark:text-[#f5f2eb] hover:border-[#e05332]"
                  }`}
                >
                  <span>{tab.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                      isSelected
                        ? "bg-[#e05332] text-white"
                        : "bg-[#ded8cb] dark:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb]"
                    }`}
                  >
                    {tab.bills?.length || 0}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State */}
      {!activeTab ? (
        <div className="text-center py-16 px-4 rounded-xl border-2 border-dashed border-[#ded8cb] dark:border-white/10 bg-white/60 dark:bg-[#15171c]/60 font-mono space-y-4">
          <Layers className="w-10 h-10 text-[#e05332] mx-auto" />
          <div>
            <h3 className="font-black text-lg font-heading text-[#1c1917] dark:text-white">
              No Trip or Flatmate Tabs Yet
            </h3>
            <p className="text-xs text-[#756f68] max-w-md mx-auto mt-1">
              Create a tab to track multiple bills across a weekend trip, shared apartment, or team offsite — 100% offline.
            </p>
          </div>
          <div className="flex items-center justify-center flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                playTick?.();
                const demo = onLoadDemoTab();
                showToast(`Loaded demo trip "${demo.name}" ✨`);
              }}
              className="px-4 py-2 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Demo Trip (Goa Weekend)
            </button>
            <button
              type="button"
              onClick={() => {
                playTick?.();
                setShowCreateForm(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Tab
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Tab Executive Strip */}
          <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30">
                  {activeTab.category}
                </span>
                <h3 className="text-xl font-black font-heading text-[#1c1917] dark:text-white">
                  {activeTab.name}
                </h3>
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                    summary.isFullySettled
                      ? "bg-[#0d9488]/10 text-[#0d9488] border-[#0d9488]/40"
                      : "bg-[#e05332]/10 text-[#e05332] border-[#e05332]/40"
                  }`}
                >
                  {summary.isFullySettled
                    ? "SETTLED ✓"
                    : `${summary.settlements.length} ${
                        summary.settlements.length === 1 ? "TRANSFER" : "TRANSFERS"
                      } LEFT`}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-3 py-1.5 rounded-lg bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Trip Summary
                </button>
                <button
                  type="button"
                  onClick={() => onShareTab(activeTab)}
                  className="px-3 py-1.5 rounded-lg bg-[#ffffff] hover:bg-[#f5f2eb] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#e05332]" />
                  Share Tab Link
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="px-3 py-1.5 rounded-lg bg-[#ffffff] hover:bg-[#f5f2eb] dark:bg-[#1e2129] dark:hover:bg-white/10 text-[#1c1917] dark:text-[#f5f2eb] text-xs font-mono font-bold border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#0d9488]" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete tab "${activeTab.name}"?`)) {
                      playTick?.();
                      onDeleteTab(activeTab.id);
                      showToast(`Deleted "${activeTab.name}"`);
                    }
                  }}
                  className="p-1.5 rounded-lg bg-[#ffffff] hover:bg-rose-50 hover:text-rose-600 dark:bg-[#1e2129] dark:hover:bg-rose-950/40 text-[#756f68] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm cursor-pointer"
                  title="Delete Tab"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Executive Metric Cells */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="text-[10px] uppercase text-[#756f68] block">Total Trip Spend</span>
                <span className="text-lg sm:text-xl font-black text-[#e05332] dark:text-[#f97316]">
                  {formatCurrency(summary.totalSpent, tabCurrency)}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="text-[10px] uppercase text-[#756f68] block">Bills Logged</span>
                <span className="text-lg sm:text-xl font-black text-[#1c1917] dark:text-[#f5f2eb]">
                  {summary.billCount}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="text-[10px] uppercase text-[#756f68] block">Active Crew</span>
                <span className="text-lg sm:text-xl font-black text-[#0d9488]">
                  {summary.memberStats.length}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b]">
                <span className="text-[10px] uppercase text-[#756f68] block">Recorded Repayments</span>
                <span className="text-lg sm:text-xl font-black text-[#d97706]">
                  {activeTab.recordedPayments?.length || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Running Ledger & Optimal Final Transfers */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Member Net Balances */}
            <div className="lg:col-span-7 bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#ded8cb] dark:border-white/10 pb-3">
                <h3 className="font-black text-base font-heading">Member Running Balances</h3>
                <form onSubmit={handleAddSingleMember} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Add member..."
                    value={newSingleMember}
                    onChange={(e) => setNewSingleMember(e.target.value)}
                    className="w-28 sm:w-36 px-2.5 py-1 text-xs font-mono rounded-md bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#ded8cb] dark:border-[#2e323b] focus:outline-none focus:border-[#e05332]"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-md bg-[#1c1917] dark:bg-[#f5f2eb] text-white dark:text-[#1c1917] text-xs font-mono font-bold cursor-pointer flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    Add
                  </button>
                </form>
              </div>

              <div className="divide-y divide-[#ded8cb] dark:divide-white/5">
                {summary.memberStats.map((m) => {
                  const isCreditor = m.netBalance > 0.01;
                  const isDebtor = m.netBalance < -0.01;
                  const tabMember = activeTab.members?.find((tm) => tm.id === m.id);
                  const savedVpa = tabMember?.upiId || getMemberUpiId(m.name);
                  const isEditingUpi = editingMemberUpiId === m.id;
                  return (
                    <div key={m.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-mono font-bold shrink-0 border-2 border-[#1c1917] dark:border-[#2e323b]"
                            style={{ backgroundColor: m.color }}
                          >
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm truncate text-[#1c1917] dark:text-[#f5f2eb]">
                                {m.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  playTick?.();
                                  if (isEditingUpi) {
                                    setEditingMemberUpiId(null);
                                  } else {
                                    setEditingMemberUpiId(m.id);
                                    setMemberUpiDraft(savedVpa || "");
                                  }
                                }}
                                className={`p-1 rounded hover:bg-[#ede7dc] dark:hover:bg-white/10 transition-colors cursor-pointer ${
                                  savedVpa ? "text-[#0d9488]" : "text-[#756f68] hover:text-[#e05332]"
                                }`}
                                title={savedVpa ? `UPI: ${savedVpa} (click to edit)` : `Add UPI ID for ${m.name}`}
                              >
                                <Wallet className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[11px] font-mono text-[#756f68] dark:text-[#a39cae]">
                              Paid: {formatCurrency(m.totalPaid, tabCurrency)} · Fair Share:{" "}
                              {formatCurrency(m.totalShare, tabCurrency)}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono text-xs font-bold">
                          {isCreditor && (
                            <span className="px-2.5 py-1 rounded-md bg-[#0d9488]/10 text-[#0d9488] border border-[#0d9488]/30">
                              +{formatCurrency(m.netBalance, tabCurrency)}
                            </span>
                          )}
                          {isDebtor && (
                            <span className="px-2.5 py-1 rounded-md bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30">
                              -{formatCurrency(Math.abs(m.netBalance), tabCurrency)}
                            </span>
                          )}
                          {!isCreditor && !isDebtor && (
                            <span className="px-2.5 py-1 rounded-md bg-[#f5f2eb] dark:bg-white/5 text-[#756f68] border border-[#ded8cb] dark:border-white/10">
                              Settled ✓
                            </span>
                          )}
                        </div>
                      </div>

                      {isEditingUpi && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const clean = memberUpiDraft.trim();
                            onUpdateMemberUpi?.(activeTab.id, m.id, clean);
                            playTick?.();
                            setEditingMemberUpiId(null);
                            showToast(clean ? `Saved UPI ID for ${m.name}` : `Cleared UPI ID for ${m.name}`);
                          }}
                          className="pl-11 flex items-center gap-1.5 font-mono"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={memberUpiDraft}
                            onChange={(e) => setMemberUpiDraft(e.target.value)}
                            placeholder={`UPI ID for ${m.name} (e.g. name@upi)`}
                            className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-md bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#1c1917] dark:border-[#2e323b] focus:outline-none focus:border-[#e05332]"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-md bg-[#0d9488] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemberUpiId(null)}
                            className="p-1 text-[#756f68] hover:text-[#e05332] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Final Minimized Transfers + Recorded Payments */}
            <div className="lg:col-span-5 bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
              <div className="flex items-center justify-between border-b border-[#ded8cb] dark:border-white/10 pb-3">
                <h3 className="font-black text-base font-heading">Final Settlement Transfers</h3>
                <span className="text-[11px] font-mono font-bold text-[#0d9488]">
                  {summary.settlements.length} Remaining
                </span>
              </div>

              {summary.settlements.length === 0 ? (
                <div className="text-center py-6 px-4 rounded-xl border-2 border-dashed border-[#ded8cb] dark:border-white/10 font-mono">
                  <CheckCircle2 className="w-8 h-8 text-[#0d9488] mx-auto mb-2" />
                  <p className="font-bold text-sm">This tab is completely settled!</p>
                </div>
              ) : (
                <div className="space-y-2.5 font-mono">
                  {summary.settlements.map((s, idx) => {
                    const creditor = activeTab.members?.find(
                      (m) => m.id === s.toId || m.name.toLowerCase() === s.to.toLowerCase()
                    );
                    const creditorVpa = creditor?.upiId || getMemberUpiId(s.to);
                    return (
                      <div
                        key={`${s.fromId}-${s.toId}-${idx}`}
                        className="p-3 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 text-xs">
                            <span className="font-bold truncate">{s.from}</span>
                            <ArrowRight className="w-3 h-3 text-[#e05332] shrink-0" />
                            <span className="font-bold truncate">{s.to}</span>
                          </div>
                          <span className="font-black text-sm text-[#0d9488] shrink-0">
                            {s.formatted}
                          </span>
                        </div>
                        <div className="flex items-center flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              playTick?.();
                              onRecordPayment(activeTab.id, {
                                fromId: s.fromId,
                                toId: s.toId,
                                amount: s.amount
                              });
                              showToast(`Recorded ${s.from} ➔ ${s.to} (${s.formatted}) ✓`);
                            }}
                            className="flex-1 py-1.5 px-2.5 rounded-md bg-[#0d9488] hover:bg-[#0f766e] text-white text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Settled
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTick?.();
                              onOpenQRForAmount({
                                amount: s.amount,
                                currency: tabCurrency,
                                label: `${s.from} ➔ ${s.to}`,
                                payeeName: s.to,
                                payerName: s.from,
                                initialUpiId: creditorVpa,
                                note: activeTab.name
                              });
                            }}
                            className="py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] border border-[#1c1917] dark:border-[#2e323b] text-[11px] font-bold cursor-pointer flex items-center gap-1 hover:border-[#e05332]"
                            title={`Pay ${s.to} via UPI`}
                          >
                            <QrCode className="w-3 h-3 text-[#e05332]" />
                            {tabCurrency === "INR" ? "QR / Pay" : "Pay"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTick?.();
                              const msg = buildPaymentNudgeText({
                                fromName: s.from,
                                toName: s.to,
                                amountFormatted: s.formatted,
                                upiId: creditorVpa,
                                sessionTitle: activeTab.name
                              });
                              navigator.clipboard?.writeText(msg);
                              showToast(`Copied nudge for ${s.from}!`);
                            }}
                            className="py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] border border-[#1c1917] dark:border-[#2e323b] text-[11px] font-bold cursor-pointer flex items-center gap-1 hover:border-[#0d9488]"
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

              {/* Recorded Repayments History with Undo */}
              {(activeTab.recordedPayments?.length || 0) > 0 && (
                <div className="pt-3 border-t border-dashed border-[#ded8cb] dark:border-white/10 space-y-2 font-mono">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#756f68] block">
                    Recorded Repayments ({activeTab.recordedPayments.length})
                  </span>
                  {activeTab.recordedPayments.map((rp) => {
                    const fromName = activeTab.members.find((m) => m.id === rp.fromId)?.name || rp.fromId;
                    const toName = activeTab.members.find((m) => m.id === rp.toId)?.name || rp.toId;
                    return (
                      <div
                        key={rp.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#0d9488]/10 border border-[#0d9488]/30 text-[11px]"
                      >
                        <span className="truncate text-[#0d9488] font-bold">
                          ✓ {fromName} paid {toName} {formatCurrency(rp.amount, tabCurrency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playTick?.();
                            onUndoPayment(activeTab.id, rp.id);
                            showToast("Undid recorded payment");
                          }}
                          className="text-[#756f68] hover:text-[#e05332] cursor-pointer flex items-center gap-0.5 shrink-0 font-bold"
                          title="Undo settled payment"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Undo
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bills in This Tab */}
          <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] p-5 shadow-hard space-y-4">
            <div className="flex items-center justify-between border-b border-[#ded8cb] dark:border-white/10 pb-3">
              <h3 className="font-black text-base font-heading flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#e05332]" />
                Bills in This Tab ({activeTab.bills?.length || 0})
              </h3>
              <span className="text-[11px] font-mono text-[#756f68]">
                Add more from Calculator or Saved Bills
              </span>
            </div>

            {!activeTab.bills || activeTab.bills.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-xl border-2 border-dashed border-[#ded8cb] dark:border-white/10 text-xs font-mono text-[#756f68]">
                No bills logged in this tab yet. Calculate any bill and tap <strong>Save to Tab</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
                {activeTab.bills.map((bill) => {
                  const singlePayerName =
                    bill.payerMode === "single"
                      ? activeTab.members.find((m) => m.id === bill.singlePayerId)?.name ||
                        bill.breakdown?.find((b) => b.paid > 0)?.name ||
                        "Member"
                      : "Multiple Payers";

                  return (
                    <div
                      key={bill.id}
                      className="p-3.5 rounded-lg bg-[#f5f2eb]/70 dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#e05332]/10 text-[#e05332] border border-[#e05332]/30">
                              {bill.category || "Dining"}
                            </span>
                            <span className="text-[10px] text-[#756f68] flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(bill.createdAt).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric"
                              })}
                            </span>
                          </div>
                          <h4 className="font-bold text-sm font-heading text-[#1c1917] dark:text-white truncate">
                            {bill.title}
                          </h4>
                          <p className="text-[11px] text-[#756f68] mt-0.5">
                            Paid by <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">{singlePayerName}</span> ·{" "}
                            <span className="capitalize">{bill.mode}</span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-base font-black text-[#e05332] dark:text-[#f97316]">
                            {formatCurrency(bill.total, bill.currency || tabCurrency)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#ded8cb] dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => {
                            playTick?.();
                            onLoadBillIntoCalc(bill, activeTab.members);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] hover:border-[#e05332] border border-[#1c1917] dark:border-[#2e323b] text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Upload className="w-3 h-3 text-[#0d9488]" />
                          Load into Calc
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playTick?.();
                            onRemoveBill(activeTab.id, bill.id);
                            showToast(`Removed "${bill.title}" from tab`);
                          }}
                          className="py-1.5 px-2.5 rounded-md bg-white dark:bg-[#181a20] hover:text-rose-600 border border-[#ded8cb] dark:border-[#2e323b] text-[11px] font-bold text-[#756f68] cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
