import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import confetti from "canvas-confetti";
import { Sparkles, Users, Receipt, Scale, Percent, Hash } from "lucide-react";

import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  TIP_PRESETS,
  DEFAULT_FRIENDS,
  createRandomFriends
} from "./constants/index.js";
import {
  formatCurrency,
  calculateSplit,
  calculateItemizedSplit,
  calculateCustomSplit,
  reconcileAmountsByLargestRemainder,
  buildReceiptSummary,
  buildPartyWithBalances,
  calculateSettlements,
  exportToCSV,
  getShareableUrlAsync,
  decodeSessionStateAsync,
  getShareableTabUrlAsync,
  decodeTabStateAsync,
  readStorage,
  writeStorage,
  readJsonStorage,
  writeJsonStorage,
  createHistoryEntry,
  createBillSnapshotFromWorkspace,
  createBillSnapshotFromHistory,
  aggregateTabBalances,
  buildTabWhatsAppSummary,
  getMemberUpiId
} from "./utils/index.js";

import { useTheme } from "./hooks/useTheme";
import { useAudioHaptics } from "./hooks/useAudioHaptics";
import { useSplitKeyboardShortcuts } from "./hooks/useSplitKeyboardShortcuts";
import { useTabs } from "./hooks/useTabs";
import { usePwaInstall } from "./hooks/usePwaInstall";

import Navbar from "./components/Navbar";
import SessionHeader from "./components/SessionHeader";
import EqualSplitForm from "./components/EqualSplitForm";
import ItemizedSplitForm from "./components/ItemizedSplitForm";
import CustomSplitForm from "./components/CustomSplitForm";
import TaxAndDiscount from "./components/TaxAndDiscount";
import TipSelector from "./components/TipSelector";
import GroupManager from "./components/GroupManager";
import ReceiptCard from "./components/ReceiptCard";
import SettlementLedgerView from "./components/SettlementLedgerView";
import AnalyticsView from "./components/AnalyticsView";
import HistoryView from "./components/HistoryView";
import TabsView from "./components/TabsView";
import Footer from "./components/Footer";
import BackToTop from "./components/BackToTop";

import UpiModal from "./components/UpiModal";
import SettlementModal from "./components/SettlementModal";
import SmartPasteModal from "./components/SmartPasteModal";
import SampleReceiptsModal from "./components/SampleReceiptsModal";
import HelpModal from "./components/HelpModal";
import ShareSheetModal from "./components/ShareSheetModal";

const DEFAULT_ITEMS = [
  { id: "item_1", name: "Starters & Appetizers", price: "600", sharedBy: ["p1", "p2", "p3", "p4"] },
  { id: "item_2", name: "Main Course Platters", price: "1200", sharedBy: ["p1", "p2", "p3", "p4"] },
  { id: "item_3", name: "Cocktails & Drinks", price: "600", sharedBy: ["p1", "p2"] }
];

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    soundEnabled,
    toggleSound,
    playTipChime,
    playSuccessChime,
    playTick,
    playBlipDown,
    playPaperFeed
  } = useAudioHaptics();

  const [currentTab, setCurrentTab] = useState("calc");
  const [sessionTitle, setSessionTitle] = useState("Friday Dinner");
  const [sessionCategory, setSessionCategory] = useState("Dining");
  const [splitMode, setSplitMode] = useState("equal");

  const [currency, setCurrency] = useState(() => {
    const stored = readStorage("quicksplit-currency", DEFAULT_CURRENCY);
    return CURRENCIES[stored] ? stored : DEFAULT_CURRENCY;
  });

  // Calculation Inputs
  const [billInput, setBillInput] = useState("2400");
  const [tipPercent, setTipPercent] = useState(15);
  const [isCustomTip, setIsCustomTip] = useState(false);
  const [customTipInput, setCustomTipInput] = useState("");
  const [roundUp, setRoundUp] = useState(false);
  const [discountVal, setDiscountVal] = useState(0);
  const [discountType, setDiscountType] = useState("percent");
  const [taxPercent, setTaxPercent] = useState(0);
  const [tipBasis, setTipBasis] = useState("post-discount");
  const [customSplitValues, setCustomSplitValues] = useState({
    shares: {},
    percent: {},
    exact: {}
  });
  const [receiptFeedCount, setReceiptFeedCount] = useState(0);

  // Single Source of Truth for Participants & Payer State
  const [friends, setFriends] = useState(() => createRandomFriends(4));
  const [payerMode, setPayerMode] = useState("single");
  const [singlePayerId, setSinglePayerId] = useState("p1");
  const [items, setItems] = useState(DEFAULT_ITEMS);

  // Dialog & Feedback State
  const [toastMessage, setToastMessage] = useState("");
  const [showQRModal, setShowQRModal] = useState(false);
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  const [showSmartPasteModal, setShowSmartPasteModal] = useState(false);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [history, setHistory] = useState(() => readJsonStorage("quicksplit-history", []) || []);
  const [qrOverride, setQrOverride] = useState(null);
  const [shareSheet, setShareSheet] = useState({
    isOpen: false,
    url: "",
    title: "",
    subtitle: "",
    summaryText: "",
    kind: "check"
  });

  const {
    tabs,
    activeTab,
    setActiveTabId,
    createTab,
    loadDemoTab,
    deleteTab,
    addMemberToTab,
    updateMemberUpiId,
    addBillToTab,
    removeBillFromTab,
    recordPayment,
    undoRecordedPayment,
    importSharedTab
  } = useTabs();

  const billInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(""), 2800);
  }, []);

  const handlePwaOfflineReady = useCallback(() => {
    showToast("QuickSplit Pro cached for 100% offline use ✓");
  }, [showToast]);

  const handlePwaUpdateReady = useCallback(() => {
    showToast("New app version ready — refreshing cleanly...");
  }, [showToast]);

  const {
    canInstall: canInstallPwa,
    promptInstall: handleInstallPwa,
    isOffline,
    offlineReady
  } = usePwaInstall({
    onOfflineReady: handlePwaOfflineReady,
    onUpdateReady: handlePwaUpdateReady
  });

  // Restore Shared Check (#share=) or Shared Tab (#tab=) Deep-Link on Initial Mount
  useEffect(() => {
    let cancelled = false;
    const hash = window.location.hash || "";

    if (hash.startsWith("#tab=")) {
      const tabCode = hash.slice("#tab=".length);
      if (tabCode) {
        decodeTabStateAsync(tabCode).then((restoredTab) => {
          if (cancelled || !restoredTab) return;
          importSharedTab(restoredTab);
          setCurrentTab("tabs");
          showToast(`Loaded shared tab: "${restoredTab.name}" ✨`);
        });
      }
      return () => {
        cancelled = true;
      };
    }

    let code = "";
    if (hash.startsWith("#share=")) {
      code = hash.slice("#share=".length);
    } else {
      const params = new URLSearchParams(window.location.search);
      code = params.get("share") || "";
    }
    if (!code) return;

    decodeSessionStateAsync(code).then((restored) => {
      if (cancelled || !restored) return;

      if (restored.title) setSessionTitle(restored.title);
      if (restored.category) setSessionCategory(restored.category);
      if (restored.currency) setCurrency(restored.currency);
      if (restored.splitMode) setSplitMode(restored.splitMode);
      if (restored.billInput !== undefined) setBillInput(restored.billInput);

      const isPreset = TIP_PRESETS.includes(restored.tipPercent);
      setTipPercent(isPreset ? restored.tipPercent : 15);
      setIsCustomTip(!isPreset);
      setCustomTipInput(isPreset ? "" : String(restored.tipPercent));

      setRoundUp(Boolean(restored.roundUp));
      setDiscountVal(restored.discountVal ?? 0);
      setDiscountType(restored.discountType || "percent");
      setTaxPercent(restored.taxPercent ?? 0);
      setTipBasis(restored.tipBasis === "pre-discount" ? "pre-discount" : "post-discount");
      if (restored.customSplitValues && restored.splitMode && ["shares", "percent", "exact"].includes(restored.splitMode)) {
        setCustomSplitValues((prev) => ({
          ...prev,
          [restored.splitMode]: restored.customSplitValues
        }));
      }

      if (Array.isArray(restored.friends) && restored.friends.length > 0) {
        setFriends(restored.friends);
      }
      if (restored.payerMode) setPayerMode(restored.payerMode);
      if (restored.singlePayerId) setSinglePayerId(restored.singlePayerId);
      if (Array.isArray(restored.items) && restored.items.length > 0) {
        setItems(restored.items);
      }

      showToast(`Loaded shared check: "${restored.title}" ✨`);
    });

    return () => {
      cancelled = true;
    };
  }, [showToast, importSharedTab]);

  useEffect(() => {
    writeStorage("quicksplit-currency", currency);
  }, [currency]);

  useEffect(() => {
    writeJsonStorage("quicksplit-history", history);
  }, [history]);

  // Keep singlePayerId valid whenever roster changes
  const effectiveSinglePayerId = useMemo(
    () => (friends.some((f) => f.id === singlePayerId) ? singlePayerId : friends[0]?.id || ""),
    [friends, singlePayerId]
  );

  const numericBill = useMemo(() => {
    const parsed = parseFloat(billInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [billInput]);

  const activeTipRate = useMemo(() => {
    if (!isCustomTip) return tipPercent;
    const parsed = parseFloat(customTipInput);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [isCustomTip, customTipInput, tipPercent]);

  const equalSplit = useMemo(
    () =>
      calculateSplit(numericBill, activeTipRate, friends.length, roundUp, taxPercent, discountVal, discountType, {
        tipBasis
      }),
    [numericBill, activeTipRate, friends.length, roundUp, taxPercent, discountVal, discountType, tipBasis]
  );

  const itemizedSplit = useMemo(
    () =>
      calculateItemizedSplit(items, activeTipRate, friends, roundUp, taxPercent, discountVal, discountType, {
        tipBasis
      }),
    [items, activeTipRate, friends, roundUp, taxPercent, discountVal, discountType, tipBasis]
  );

  const customSplit = useMemo(() => {
    const mode = splitMode === "shares" || splitMode === "percent" || splitMode === "exact" ? splitMode : "shares";
    return calculateCustomSplit({
      bill: numericBill,
      tipPercent: activeTipRate,
      friends,
      mode,
      customValues: customSplitValues[mode] || {},
      roundUp,
      taxPercent,
      discountVal,
      discountType,
      tipBasis
    });
  }, [splitMode, numericBill, activeTipRate, friends, customSplitValues, roundUp, taxPercent, discountVal, discountType, tipBasis]);

  const activeSplit = useMemo(() => {
    if (splitMode === "itemized") {
      return {
        bill: itemizedSplit.subtotal,
        discountVal: itemizedSplit.discountVal,
        discountType: itemizedSplit.discountType,
        discountAmount: itemizedSplit.discountAmount,
        discountedSubtotal: itemizedSplit.discountedSubtotal,
        taxPercent: itemizedSplit.taxPercent,
        taxAmount: itemizedSplit.taxAmount,
        tipPercent: itemizedSplit.tipPercent,
        tipAmount: itemizedSplit.tipAmount,
        tipBasis: itemizedSplit.tipBasis,
        total: itemizedSplit.total,
        rawTotal: itemizedSplit.rawTotal,
        people: friends.length,
        perPerson: friends.length > 0 ? itemizedSplit.total / friends.length : 0,
        isRounded: itemizedSplit.isRounded,
        roundingDifference: itemizedSplit.roundingDifference,
        shares: itemizedSplit.shares,
        discountedShares: itemizedSplit.discountedShares,
        tipShares: itemizedSplit.tipShares,
        breakdown: itemizedSplit.breakdown
      };
    }
    if (splitMode === "shares" || splitMode === "percent" || splitMode === "exact") {
      return customSplit;
    }
    return equalSplit;
  }, [splitMode, equalSplit, itemizedSplit, customSplit, friends.length]);

  const partyWithShares = useMemo(
    () =>
      buildPartyWithBalances({
        friends,
        splitMode,
        activeSplit,
        itemizedSplit,
        payerMode,
        singlePayerId: effectiveSinglePayerId
      }),
    [friends, splitMode, activeSplit, itemizedSplit, payerMode, effectiveSinglePayerId]
  );

  const settlements = useMemo(
    () => calculateSettlements(partyWithShares, currency),
    [partyWithShares, currency]
  );

  const handleUpdatePaidAmount = useCallback((friendId, rawValue) => {
    const num = parseFloat(rawValue);
    const safeAmount = Number.isFinite(num) && num >= 0 ? num : 0;
    setFriends((prev) =>
      prev.map((f) => (f.id === friendId ? { ...f, paidAmount: safeAmount } : f))
    );
  }, []);

  const toggleFriendPaid = useCallback(
    (id) => {
      playTick();
      setFriends((prev) => prev.map((f) => (f.id === id ? { ...f, paid: !f.paid } : f)));
    },
    [playTick]
  );

  const handleShareLink = useCallback(async () => {
    playTick();
    const url = await getShareableUrlAsync({
      title: sessionTitle,
      category: sessionCategory,
      currency,
      splitMode,
      billInput,
      tipPercent: activeTipRate,
      roundUp,
      discountVal,
      discountType,
      taxPercent,
      tipBasis,
      customSplitValues:
        splitMode === "shares" || splitMode === "percent" || splitMode === "exact"
          ? customSplitValues[splitMode] || {}
          : undefined,
      payerMode,
      singlePayerId: effectiveSinglePayerId,
      friends,
      items
    });

    const summaryText =
      activeSplit.bill > 0
        ? buildReceiptSummary(
            activeSplit,
            currency,
            partyWithShares,
            items,
            splitMode === "itemized",
            settlements
          )
        : "";

    setShareSheet({
      isOpen: true,
      url,
      title: sessionTitle || "Bill Split",
      subtitle: `${friends.length} people • ${formatCurrency(activeSplit.total, currency)}`,
      summaryText,
      kind: "check"
    });
  }, [
    sessionTitle,
    sessionCategory,
    currency,
    splitMode,
    billInput,
    activeTipRate,
    roundUp,
    discountVal,
    discountType,
    taxPercent,
    tipBasis,
    customSplitValues,
    payerMode,
    effectiveSinglePayerId,
    friends,
    items,
    activeSplit,
    partyWithShares,
    settlements,
    playTick
  ]);

  const handleSaveHistory = useCallback(
    (silent = false) => {
      if (activeSplit.bill <= 0) {
        if (!silent) showToast("Enter a bill amount before saving");
        return;
      }

      const entry = createHistoryEntry({
        sessionTitle,
        sessionCategory,
        splitMode,
        activeSplit,
        discountVal,
        discountType,
        taxPercent,
        tipBasis,
        customSplitValues:
          splitMode === "shares" || splitMode === "percent" || splitMode === "exact"
            ? customSplitValues[splitMode] || {}
            : undefined,
        currency,
        items,
        friends,
        payerMode,
        singlePayerId: effectiveSinglePayerId
      });

      setHistory((prev) => [entry, ...prev.filter((i) => i.id !== entry.id)].slice(0, 20));
      if (!silent) {
        setReceiptFeedCount((c) => c + 1);
        playPaperFeed();
        playSuccessChime();
        showToast("Check saved to local history! 💾");
      }
    },
    [
      activeSplit,
      sessionTitle,
      sessionCategory,
      splitMode,
      discountVal,
      discountType,
      taxPercent,
      tipBasis,
      customSplitValues,
      currency,
      items,
      friends,
      payerMode,
      effectiveSinglePayerId,
      showToast,
      playPaperFeed,
      playSuccessChime
    ]
  );

  const handleCopySummary = useCallback(async () => {
    if (activeSplit.bill <= 0) {
      showToast("Please enter a bill amount first");
      return;
    }

    const text = buildReceiptSummary(
      activeSplit,
      currency,
      partyWithShares,
      items,
      splitMode === "itemized",
      settlements
    );

    try {
      await navigator.clipboard.writeText(text);
      handleSaveHistory(true);
      playSuccessChime();
      confetti({ particleCount: 85, spread: 60, origin: { y: 0.65 } });
      showToast("Receipt copied! Ready to paste in WhatsApp/Slack ✨");
    } catch {
      showToast("Could not access clipboard");
    }
  }, [activeSplit, currency, partyWithShares, items, splitMode, settlements, handleSaveHistory, playSuccessChime, showToast]);

  const handleShare = useCallback(async () => {
    if (activeSplit.bill <= 0) {
      showToast("Please enter a bill amount first");
      return;
    }
    handleSaveHistory(true);
    await handleShareLink();
  }, [activeSplit.bill, handleSaveHistory, handleShareLink, showToast]);

  const handlePrint = useCallback(() => {
    playTick();
    handleSaveHistory(true);
    window.print();
  }, [playTick, handleSaveHistory]);

  const handleExportCSV = useCallback(() => {
    playTick();
    exportToCSV(activeSplit, currency, partyWithShares, splitMode === "itemized" ? items : []);
    showToast("CSV summary spreadsheet exported! 📊");
  }, [splitMode, activeSplit, currency, partyWithShares, items, playTick, showToast]);

  const handleReset = useCallback(() => {
    playBlipDown();
    setDiscountVal(0);
    setTaxPercent(0);
    setTipPercent(15);
    setIsCustomTip(false);
    setCustomTipInput("");
    setRoundUp(false);
    setPayerMode("single");

    if (splitMode === "equal") {
      const freshFriends = createRandomFriends(4);
      setBillInput("");
      setFriends(freshFriends);
      setSinglePayerId(freshFriends[0].id);
      showToast("Equal split reset to defaults");
      billInputRef.current?.focus();
    } else {
      setItems([]);
      setFriends((prev) => prev.map((f, idx) => ({ ...f, paid: idx === 0, paidAmount: 0 })));
      showToast("Itemized order list cleared");
    }
  }, [splitMode, playBlipDown, showToast]);

  const handleRestoreHistory = useCallback(
    (item) => {
      playTick();
      const restoredMode = item.mode || item.splitMode || "equal";
      if (item.title) setSessionTitle(item.title);
      if (item.category) setSessionCategory(item.category);
      setCurrency(CURRENCIES[item.currency] ? item.currency : DEFAULT_CURRENCY);
      setSplitMode(restoredMode);
      setDiscountVal(item.discountVal ?? 0);
      setDiscountType(item.discountType || "percent");
      setTaxPercent(item.taxPercent ?? 0);
      setTipBasis(item.tipBasis === "pre-discount" ? "pre-discount" : "post-discount");
      if (item.customSplitValues && ["shares", "percent", "exact"].includes(restoredMode)) {
        setCustomSplitValues((prev) => ({
          ...prev,
          [restoredMode]: item.customSplitValues
        }));
      }

      if (restoredMode === "itemized" && Array.isArray(item.items)) {
        setItems(item.items);
      } else {
        setBillInput(String(item.bill ?? ""));
      }

      const restoredTip = Number.isFinite(Number(item.tipPercent)) ? Number(item.tipPercent) : 15;
      const isPreset = TIP_PRESETS.includes(restoredTip);
      setTipPercent(isPreset ? restoredTip : 15);
      setIsCustomTip(!isPreset);
      setCustomTipInput(isPreset ? "" : String(restoredTip));
      setRoundUp(Boolean(item.isRounded));

      if (Array.isArray(item.friends) && item.friends.length > 0) {
        setFriends(
          item.friends.map((f, idx) => ({
            id: f.id || `p_${idx + 1}`,
            name: f.name || `Friend ${idx + 1}`,
            color: f.color || DEFAULT_FRIENDS[idx % DEFAULT_FRIENDS.length].color,
            paid: Boolean(f.paid),
            paidAmount: Number(f.paidAmount) || 0
          }))
        );
      }

      setPayerMode(item.payerMode === "multiple" ? "multiple" : "single");
      if (item.singlePayerId) setSinglePayerId(item.singlePayerId);

      setCurrentTab("calc");
      showToast(`Restored: ${item.title || "Bill Split"}! ✨`);
    },
    [playTick, showToast]
  );

  const handleLoadSample = useCallback(
    (sample) => {
      playSuccessChime();
      setSessionTitle(sample.title.replace(/^[^a-zA-Z0-9]+/, "").trim());
      setCurrency(sample.currency);
      setSplitMode("itemized");
      setItems(sample.items);
      setDiscountVal(sample.discount || 0);
      setDiscountType(sample.discountType || "percent");
      setTaxPercent(sample.taxPercent || 0);
      const sampleTip = sample.tipPercent ?? 15;
      const isPreset = TIP_PRESETS.includes(sampleTip);
      setTipPercent(isPreset ? sampleTip : 15);
      setIsCustomTip(!isPreset);
      setCustomTipInput(isPreset ? "" : String(sampleTip));
      showToast(`Loaded ${sample.title}! ✨`);
    },
    [playSuccessChime, showToast]
  );

  const handleImportParsedItems = useCallback(
    (newParsedItems, adjustments = {}) => {
      setCurrentTab("calc");
      setSplitMode("itemized");
      setItems((prev) => [...prev, ...newParsedItems]);
      if (adjustments.taxPercent > 0) {
        setTaxPercent(adjustments.taxPercent);
      }
      if (adjustments.discountAmount > 0) {
        setDiscountType("amount");
        setDiscountVal(adjustments.discountAmount);
      }
      const sourceLabel = adjustments.source === "ocr" ? "scanned receipt" : "receipt text";
      showToast(`Imported ${newParsedItems.length} items from ${sourceLabel}!`);
    },
    [showToast]
  );

  const handleDeleteHistory = useCallback(
    (id) => {
      playBlipDown();
      setHistory((prev) => prev.filter((item) => item.id !== id));
      showToast("Bill removed from history");
    },
    [playBlipDown, showToast]
  );

  const handleClearAllHistory = useCallback(() => {
    playBlipDown();
    setHistory([]);
    showToast("History cleared");
  }, [playBlipDown, showToast]);

  const handleSaveWorkspaceToTab = useCallback(
    (tabId) => {
      if (activeSplit.total <= 0) {
        showToast("Enter a bill amount before adding to a tab");
        return;
      }
      const snapshot = createBillSnapshotFromWorkspace({
        sessionTitle,
        sessionCategory,
        currency,
        splitMode,
        activeSplit,
        partyWithShares,
        payerMode,
        singlePayerId: effectiveSinglePayerId
      });
      addBillToTab(tabId, snapshot);
      setReceiptFeedCount((c) => c + 1);
      playPaperFeed();
      playSuccessChime();
      const targetName = tabs.find((t) => t.id === tabId)?.name || "Tab";
      showToast(`Saved "${sessionTitle}" to ${targetName} 🧳`);
    },
    [
      activeSplit,
      sessionTitle,
      sessionCategory,
      currency,
      splitMode,
      partyWithShares,
      payerMode,
      effectiveSinglePayerId,
      addBillToTab,
      tabs,
      playSuccessChime,
      showToast
    ]
  );

  const handleCreateTabAndSaveWorkspace = useCallback(
    (tabName) => {
      if (activeSplit.total <= 0) {
        showToast("Enter a bill amount before creating a tab");
        return;
      }
      const created = createTab({
        name: tabName,
        category: sessionCategory === "Utilities" ? "Flatmates" : sessionCategory,
        currency,
        members: friends
      });
      const snapshot = createBillSnapshotFromWorkspace({
        sessionTitle,
        sessionCategory,
        currency,
        splitMode,
        activeSplit,
        partyWithShares,
        payerMode,
        singlePayerId: effectiveSinglePayerId
      });
      addBillToTab(created.id, snapshot);
      playSuccessChime();
      showToast(`Created "${created.name}" and added "${sessionTitle}" 🧳`);
    },
    [
      activeSplit,
      createTab,
      sessionCategory,
      currency,
      friends,
      sessionTitle,
      splitMode,
      partyWithShares,
      payerMode,
      effectiveSinglePayerId,
      addBillToTab,
      playSuccessChime,
      showToast
    ]
  );

  const handleAddHistoryToTab = useCallback(
    (historyItem, tabId) => {
      const snapshot = createBillSnapshotFromHistory(historyItem);
      addBillToTab(tabId, snapshot);
      playSuccessChime();
      const targetName = tabs.find((t) => t.id === tabId)?.name || "Tab";
      showToast(`Added "${snapshot.title}" to ${targetName} 🧳`);
    },
    [addBillToTab, tabs, playSuccessChime, showToast]
  );

  const handleCreateTabFromHistory = useCallback(
    (historyItem, tabName) => {
      const snapshot = createBillSnapshotFromHistory(historyItem);
      const created = createTab({
        name: tabName,
        category: historyItem.category === "Utilities" ? "Flatmates" : historyItem.category || "Travel",
        currency: snapshot.currency,
        members: snapshot.breakdown.map((b) => ({ id: b.memberId, name: b.name, color: b.color }))
      });
      addBillToTab(created.id, snapshot);
      playSuccessChime();
      showToast(`Created "${created.name}" with "${snapshot.title}" 🧳`);
    },
    [createTab, addBillToTab, playSuccessChime, showToast]
  );

  const handleLoadTabBillIntoCalc = useCallback(
    (bill, tabMembers = []) => {
      setSessionTitle(bill.title || "Bill Split");
      setSessionCategory(bill.category || "Dining");
      setCurrency(CURRENCIES[bill.currency] ? bill.currency : DEFAULT_CURRENCY);
      setSplitMode(bill.mode === "itemized" ? "itemized" : "equal");
      setDiscountVal(0);
      setTaxPercent(0);
      setTipPercent(0);
      setIsCustomTip(false);
      setCustomTipInput("");
      setRoundUp(false);

      const roster = (bill.breakdown && bill.breakdown.length > 0 ? bill.breakdown : tabMembers).map((entry, idx) => {
        const memMeta = tabMembers.find((m) => m.id === entry.memberId) || {};
        return {
          id: entry.memberId || entry.id || `p_${idx + 1}`,
          name: entry.name || memMeta.name || `Member ${idx + 1}`,
          color: memMeta.color || DEFAULT_FRIENDS[idx % DEFAULT_FRIENDS.length].color,
          paid: Number(entry.paid) > 0,
          paidAmount: Number(entry.paid) || 0
        };
      });

      if (roster.length > 0) {
        setFriends(roster);
        setSinglePayerId(bill.singlePayerId || roster[0].id);
      }
      setPayerMode(bill.payerMode === "multiple" ? "multiple" : "single");

      if (bill.mode === "itemized") {
        setItems([
          {
            id: `item_${Date.now()}`,
            name: bill.title || "Tab Bill",
            price: String(bill.total || 0),
            sharedBy: roster.map((r) => r.id)
          }
        ]);
      } else {
        setBillInput(String(bill.total || ""));
      }

      setCurrentTab("calc");
      showToast(`Loaded "${bill.title}" into Calculator`);
    },
    [showToast]
  );

  const handleShareTab = useCallback(
    async (tab) => {
      playTick();
      const url = await getShareableTabUrlAsync(tab);
      const tabSummary = aggregateTabBalances(tab);
      setShareSheet({
        isOpen: true,
        url,
        title: tab.name,
        subtitle: `${tabSummary.billCount} bills • ${formatCurrency(tabSummary.totalSpent, tab.currency || currency)}`,
        summaryText: buildTabWhatsAppSummary(tab, tabSummary),
        kind: "tab"
      });
    },
    [playTick, currency]
  );

  const handleOpenQrModal = useCallback(
    (override = null) => {
      if (override && typeof override === "object" && override.amount !== undefined) {
        setQrOverride(override);
      } else {
        const primaryPayer =
          payerMode === "single"
            ? friends.find((f) => f.id === effectiveSinglePayerId) || friends[0]
            : null;
        if (primaryPayer) {
          const defaultAmount =
            splitMode === "equal"
              ? activeSplit.perPerson
              : partyWithShares.find((f) => !f.paid)?.totalShare || activeSplit.perPerson;
          setQrOverride({
            amount: defaultAmount,
            currency,
            label: `${sessionTitle || "Bill Split"} — Pay ${primaryPayer.name}`,
            payeeName: primaryPayer.name,
            payerName: "",
            initialUpiId: primaryPayer.upiId || getMemberUpiId(primaryPayer.name),
            note: sessionTitle
          });
        } else {
          setQrOverride(null);
        }
      }
      setShowQRModal(true);
    },
    [payerMode, friends, effectiveSinglePayerId, currency, sessionTitle, activeSplit.perPerson, partyWithShares, splitMode]
  );

  useSplitKeyboardShortcuts({
    onSelectTab: setCurrentTab,
    onCopySummary: handleCopySummary,
    onSaveHistory: () => handleSaveHistory(false),
    onToggleTheme: toggleTheme,
    onToggleMode: () => {
      playTick();
      const modes = ["equal", "itemized", "shares", "percent", "exact"];
      setSplitMode((prev) => {
        const nextIdx = (modes.indexOf(prev) + 1) % modes.length;
        return modes[nextIdx];
      });
    },
    onReset: handleReset,
    onOpenHelp: () => setShowHelpModal(true)
  });

  const handleSelectSplitMode = useCallback(
    (nextMode) => {
      playTick();
      if (nextMode === "percent") {
        const existing = customSplitValues.percent || {};
        const hasAny = friends.some((f) => existing[f.id] !== undefined && existing[f.id] !== "");
        if (!hasAny && friends.length > 0) {
          const equalPcts = reconcileAmountsByLargestRemainder(
            friends.map(() => 1),
            100
          );
          const seeded = {};
          friends.forEach((f, idx) => {
            seeded[f.id] = equalPcts[idx];
          });
          setCustomSplitValues((prev) => ({ ...prev, percent: seeded }));
        }
      } else if (nextMode === "exact") {
        const existing = customSplitValues.exact || {};
        const hasAny = friends.some((f) => existing[f.id] !== undefined && existing[f.id] !== "");
        if (!hasAny && friends.length > 0 && activeSplit.discountedSubtotal > 0) {
          const equalBases = reconcileAmountsByLargestRemainder(
            friends.map(() => 1),
            activeSplit.discountedSubtotal
          );
          const seeded = {};
          friends.forEach((f, idx) => {
            seeded[f.id] = equalBases[idx];
          });
          setCustomSplitValues((prev) => ({ ...prev, exact: seeded }));
        }
      }
      setSplitMode(nextMode);
    },
    [playTick, customSplitValues, friends, activeSplit.discountedSubtotal]
  );

  const taxDiscountPanel = (
    <TaxAndDiscount
      discountVal={discountVal}
      setDiscountVal={setDiscountVal}
      discountType={discountType}
      setDiscountType={setDiscountType}
      taxPercent={taxPercent}
      setTaxPercent={setTaxPercent}
      tipBasis={tipBasis}
      setTipBasis={setTipBasis}
      currency={currency}
      discountAmount={activeSplit.discountAmount}
      taxAmount={activeSplit.taxAmount}
      playTick={playTick}
    />
  );

  const tipSelectorPanel = (
    <TipSelector
      tipPercent={tipPercent}
      setTipPercent={setTipPercent}
      isCustomTip={isCustomTip}
      setIsCustomTip={setIsCustomTip}
      customTipInput={customTipInput}
      setCustomTipInput={setCustomTipInput}
      activeTipRate={activeTipRate}
      tipAmount={activeSplit.tipAmount}
      currency={currency}
      playTipChime={playTipChime}
    />
  );

  const qrDefaultAmount =
    splitMode === "equal"
      ? activeSplit.perPerson
      : partyWithShares.find((f) => !f.paid)?.totalShare || activeSplit.perPerson;

  return (
    <div
      className={`min-h-screen ${
        theme === "dark" ? "dark bg-[#0f1115] text-[#f5f2eb]" : "bg-[#f5f2eb] text-[#1c1917]"
      } font-sans transition-colors duration-200 selection:bg-[#e05332] selection:text-white flex flex-col justify-between`}
    >
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-5 py-2.5 rounded-full shadow-hard bg-[#1c1917] text-white dark:bg-[#f5f2eb] dark:text-[#1c1917] text-xs sm:text-sm font-mono font-bold transition-all no-print border-2 border-[#e05332]">
          <Sparkles className="w-4 h-4 text-[#d97706]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div>
        <Navbar
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          currency={currency}
          setCurrency={setCurrency}
          theme={theme}
          toggleTheme={toggleTheme}
          soundEnabled={soundEnabled}
          toggleSound={toggleSound}
          onShareLink={handleShareLink}
          onOpenHelp={() => setShowHelpModal(true)}
          canInstall={canInstallPwa}
          onInstallApp={handleInstallPwa}
          isOffline={isOffline}
          playTick={playTick}
        />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 w-full">
          <SessionHeader
            sessionTitle={sessionTitle}
            setSessionTitle={setSessionTitle}
            sessionCategory={sessionCategory}
            setSessionCategory={setSessionCategory}
            currency={currency}
            totalCheck={activeSplit.total}
            peopleCount={friends.length}
            tabs={tabs}
            onSaveToExistingTab={handleSaveWorkspaceToTab}
            onCreateTabAndSave={handleCreateTabAndSaveWorkspace}
            onOpenSmartPaste={() => setShowSmartPasteModal(true)}
            onOpenSampleReceipts={() => setShowSampleModal(true)}
            onShareLink={handleShareLink}
            onReset={handleReset}
            playTick={playTick}
          />

          {currentTab === "calc" && (
            <div>
              <div className="mb-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#15171c] p-3.5 sm:p-4 rounded-xl border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#e05332] text-white flex items-center justify-center font-mono font-black text-lg border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm shrink-0">
                      {splitMode === "equal"
                        ? "="
                        : splitMode === "itemized"
                        ? "÷"
                        : splitMode === "shares"
                        ? "⚖"
                        : splitMode === "percent"
                        ? "%"
                        : "#"}
                    </div>
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#e05332] dark:text-[#f97316] block">
                        Operational Mode
                      </span>
                      <h2 className="text-lg sm:text-xl font-black font-heading tracking-tight text-[#1c1917] dark:text-[#f5f2eb]">
                        {splitMode === "equal"
                          ? "Equal Division Terminal"
                          : splitMode === "itemized"
                          ? "Itemized Consumer Ledger"
                          : splitMode === "shares"
                          ? "Weighted Share Allocator"
                          : splitMode === "percent"
                          ? "Percentage Split Terminal"
                          : "Exact Amount Override Ledger"}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap sm:flex-nowrap gap-1 p-1 rounded-lg bg-[#ede7dc] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] overflow-x-auto">
                    {[
                      { id: "equal", label: "= Equal", icon: Users, activeColor: "text-[#e05332]" },
                      { id: "itemized", label: "÷ Items", icon: Receipt, activeColor: "text-[#0d9488]" },
                      { id: "shares", label: "⚖ Shares", icon: Scale, activeColor: "text-[#e05332]" },
                      { id: "percent", label: "% Percent", icon: Percent, activeColor: "text-[#0d9488]" },
                      { id: "exact", label: "# Exact", icon: Hash, activeColor: "text-[#d97706]" }
                    ].map((m) => {
                      const Icon = m.icon;
                      const active = splitMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectSplitMode(m.id)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-mono font-bold transition-all cursor-pointer whitespace-nowrap ${
                            active
                              ? `bg-white dark:bg-[#1e2129] ${m.activeColor} shadow-hard-sm`
                              : "text-[#756f68] hover:text-[#1c1917] dark:hover:text-white"
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Audit Ticker Ribbon */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
                  <div className="bg-[#fdfbf7] dark:bg-[#15171c] p-2.5 rounded-lg border-2 border-[#ded8cb] dark:border-[#2e323b] flex items-center justify-between">
                    <span className="text-[10px] text-[#756f68] uppercase">Subtotal</span>
                    <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">
                      {formatCurrency(activeSplit.bill, currency)}
                    </span>
                  </div>
                  <div className="bg-[#fdfbf7] dark:bg-[#15171c] p-2.5 rounded-lg border-2 border-[#ded8cb] dark:border-[#2e323b] flex items-center justify-between">
                    <span className="text-[10px] text-[#756f68] uppercase">Tax &amp; Tip</span>
                    <span className="font-bold text-[#0d9488]">
                      +{formatCurrency(activeSplit.taxAmount + activeSplit.tipAmount, currency)}
                    </span>
                  </div>
                  <div className="bg-[#fdfbf7] dark:bg-[#15171c] p-2.5 rounded-lg border-2 border-[#ded8cb] dark:border-[#2e323b] flex items-center justify-between">
                    <span className="text-[10px] text-[#756f68] uppercase">Total Check</span>
                    <span className="font-black text-[#e05332] dark:text-[#f97316]">
                      {formatCurrency(activeSplit.total, currency)}
                    </span>
                  </div>
                  <div className="bg-[#fdfbf7] dark:bg-[#15171c] p-2.5 rounded-lg border-2 border-[#ded8cb] dark:border-[#2e323b] flex items-center justify-between">
                    <span className="text-[10px] text-[#756f68] uppercase">Crew Status</span>
                    <span className="font-bold text-[#1c1917] dark:text-[#f5f2eb]">
                      {friends.length} ({friends.filter((f) => f.paid).length} Paid)
                    </span>
                  </div>
                </div>
              </div>

              {/* 3-Zone Tactical Workspace */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4 space-y-5">
                  {splitMode === "itemized" ? (
                    <ItemizedSplitForm
                      items={items}
                      setItems={setItems}
                      friends={friends}
                      currency={currency}
                      subtotal={itemizedSplit.subtotal}
                      showToast={showToast}
                      playTick={playTick}
                      playBlipDown={playBlipDown}
                      onOpenSmartPaste={() => setShowSmartPasteModal(true)}
                      onOpenSampleReceipts={() => setShowSampleModal(true)}
                    />
                  ) : (
                    <>
                      <EqualSplitForm
                        billInput={billInput}
                        setBillInput={setBillInput}
                        currency={currency}
                        billInputRef={billInputRef}
                        playTick={playTick}
                        playBlipDown={playBlipDown}
                      />
                      {taxDiscountPanel}
                      {tipSelectorPanel}
                    </>
                  )}
                </div>

                <div className="lg:col-span-4 space-y-5">
                  {(splitMode === "shares" || splitMode === "percent" || splitMode === "exact") && (
                    <CustomSplitForm
                      mode={splitMode}
                      friends={friends}
                      customValues={customSplitValues[splitMode] || {}}
                      onChangeValue={(friendId, val) =>
                        setCustomSplitValues((prev) => ({
                          ...prev,
                          [splitMode]: { ...(prev[splitMode] || {}), [friendId]: val }
                        }))
                      }
                      onBulkSetValues={(nextMap) =>
                        setCustomSplitValues((prev) => ({
                          ...prev,
                          [splitMode]: nextMap
                        }))
                      }
                      activeSplit={activeSplit}
                      currency={currency}
                      playTick={playTick}
                      showToast={showToast}
                    />
                  )}

                  <GroupManager
                    friends={friends}
                    setFriends={setFriends}
                    setItems={setItems}
                    roundUp={roundUp}
                    setRoundUp={setRoundUp}
                    showToast={showToast}
                    playTick={playTick}
                    playBlipDown={playBlipDown}
                  />

                  {splitMode === "itemized" && (
                    <>
                      {taxDiscountPanel}
                      {tipSelectorPanel}
                    </>
                  )}
                </div>

                <div className="md:col-span-2 lg:col-span-4">
                  <ReceiptCard
                    splitMode={splitMode}
                    activeSplit={activeSplit}
                    partyWithShares={partyWithShares}
                    currency={currency}
                    friends={friends}
                    items={items}
                    toggleFriendPaid={toggleFriendPaid}
                    onCopy={handleCopySummary}
                    onShare={handleShare}
                    onSave={() => handleSaveHistory(false)}
                    onPrint={handlePrint}
                    onReset={handleReset}
                    onOpenQR={() => handleOpenQrModal(null)}
                    onOpenSettlement={() => setCurrentTab("settle")}
                    onOpenQuickSettle={() => setShowSettlementModal(true)}
                    onExportCSV={handleExportCSV}
                    onCopyShareableLink={handleShareLink}
                    feedCount={receiptFeedCount}
                    onPlayPaperFeed={playPaperFeed}
                    showToast={showToast}
                    playTick={playTick}
                  />
                </div>
              </div>
            </div>
          )}

          {currentTab === "settle" && (
            <SettlementLedgerView
              friends={friends}
              partyWithShares={partyWithShares}
              settlements={settlements}
              totalCheck={activeSplit.total}
              sessionTitle={sessionTitle}
              payerMode={payerMode}
              setPayerMode={setPayerMode}
              singlePayerId={effectiveSinglePayerId}
              setSinglePayerId={setSinglePayerId}
              onUpdatePaidAmount={handleUpdatePaidAmount}
              currency={currency}
              onOpenQR={(override) => handleOpenQrModal(override)}
              showToast={showToast}
              playTick={playTick}
            />
          )}

          {currentTab === "analytics" && (
            <AnalyticsView
              friends={friends}
              partyWithShares={partyWithShares}
              itemizedSplit={itemizedSplit}
              activeSplit={activeSplit}
              splitMode={splitMode}
              currency={currency}
              onExportCSV={handleExportCSV}
              onPrint={handlePrint}
              playTick={playTick}
            />
          )}

          {currentTab === "history" && (
            <HistoryView
              history={history}
              tabs={tabs}
              onAddHistoryToExistingTab={handleAddHistoryToTab}
              onCreateTabFromHistory={handleCreateTabFromHistory}
              onRestoreSplit={handleRestoreHistory}
              onDeleteSplit={handleDeleteHistory}
              onClearHistory={handleClearAllHistory}
              currency={currency}
              showToast={showToast}
              playTick={playTick}
            />
          )}

          {currentTab === "tabs" && (
            <TabsView
              tabs={tabs}
              activeTab={activeTab}
              setActiveTabId={setActiveTabId}
              onCreateTab={createTab}
              onLoadDemoTab={loadDemoTab}
              onDeleteTab={deleteTab}
              onAddMember={addMemberToTab}
              onUpdateMemberUpi={updateMemberUpiId}
              onRemoveBill={removeBillFromTab}
              onRecordPayment={recordPayment}
              onUndoPayment={undoRecordedPayment}
              onLoadBillIntoCalc={handleLoadTabBillIntoCalc}
              onShareTab={handleShareTab}
              onOpenQRForAmount={(override) => handleOpenQrModal(override)}
              currentFriends={friends}
              defaultCurrency={currency}
              showToast={showToast}
              playTick={playTick}
            />
          )}
        </main>
      </div>

      <Footer
        onSelectTab={(tabId) => setCurrentTab(tabId)}
        onOpenHelp={() => setShowHelpModal(true)}
        isOffline={isOffline}
        offlineReady={offlineReady}
        canInstall={canInstallPwa}
        onInstallApp={handleInstallPwa}
        playTick={playTick}
      />

      <BackToTop playTick={playTick} />

      <UpiModal
        isOpen={showQRModal}
        onClose={() => {
          setShowQRModal(false);
          setQrOverride(null);
        }}
        amount={qrOverride ? qrOverride.amount : qrDefaultAmount}
        currency={qrOverride ? qrOverride.currency : currency}
        contextLabel={qrOverride ? qrOverride.label : ""}
        payeeName={qrOverride ? qrOverride.payeeName : ""}
        payerName={qrOverride ? qrOverride.payerName : ""}
        initialUpiId={qrOverride ? qrOverride.initialUpiId : ""}
        note={qrOverride ? qrOverride.note : sessionTitle}
        sessionTitle={sessionTitle}
        partyWithShares={qrOverride ? [] : partyWithShares}
        onMemberUpiSaved={(memberName, vpa) => {
          setFriends((prev) =>
            prev.map((f) =>
              f.name.trim().toLowerCase() === memberName.trim().toLowerCase()
                ? { ...f, upiId: vpa }
                : f
            )
          );
        }}
        showToast={showToast}
        playTick={playTick}
      />

      <SettlementModal
        isOpen={showSettlementModal}
        onClose={() => setShowSettlementModal(false)}
        friends={friends}
        settlements={settlements}
        totalCheck={activeSplit.total}
        sessionTitle={sessionTitle}
        payerMode={payerMode}
        setPayerMode={setPayerMode}
        singlePayerId={effectiveSinglePayerId}
        setSinglePayerId={setSinglePayerId}
        onUpdatePaidAmount={handleUpdatePaidAmount}
        onOpenQR={(override) => handleOpenQrModal(override)}
        currency={currency}
        showToast={showToast}
        playTick={playTick}
      />

      <ShareSheetModal
        isOpen={shareSheet.isOpen}
        onClose={() => setShareSheet((prev) => ({ ...prev, isOpen: false }))}
        url={shareSheet.url}
        title={shareSheet.title}
        subtitle={shareSheet.subtitle}
        summaryText={shareSheet.summaryText}
        kind={shareSheet.kind}
        showToast={showToast}
        playTick={playTick}
      />

      <SmartPasteModal
        isOpen={showSmartPasteModal}
        onClose={() => setShowSmartPasteModal(false)}
        onImportItems={handleImportParsedItems}
        onImportReceipt={handleImportParsedItems}
        friends={friends}
        currency={currency}
        showToast={showToast}
        playTick={playTick}
      />

      <SampleReceiptsModal
        isOpen={showSampleModal}
        onClose={() => setShowSampleModal(false)}
        onLoadSample={handleLoadSample}
        playTick={playTick}
      />

      <HelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />
    </div>
  );
}
