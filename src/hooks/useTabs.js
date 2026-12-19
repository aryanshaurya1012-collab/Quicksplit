import { useState, useEffect, useCallback, useMemo } from "react";
import { AVATAR_COLORS, DEFAULT_CURRENCY } from "../constants/index.js";
import { readJsonStorage, writeJsonStorage, readStorage, writeStorage } from "../utils/storage.js";
import { createDemoTripTab, mergeBillIntoTab } from "../utils/tabs.js";
import { getMemberUpiId, saveMemberUpiId } from "../utils/upi.js";

const TABS_STORAGE_KEY = "quicksplit-tabs";
const ACTIVE_TAB_STORAGE_KEY = "quicksplit-active-tab";

/**
 * Manages persisted Multi-Bill Trip & Flatmate Tabs in localStorage.
 */
export function useTabs() {
  const [tabs, setTabs] = useState(() => {
    const stored = readJsonStorage(TABS_STORAGE_KEY, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [activeTabId, setActiveTabId] = useState(() => {
    return readStorage(ACTIVE_TAB_STORAGE_KEY, "") || "";
  });

  useEffect(() => {
    writeJsonStorage(TABS_STORAGE_KEY, tabs);
  }, [tabs]);

  useEffect(() => {
    writeStorage(ACTIVE_TAB_STORAGE_KEY, activeTabId);
  }, [activeTabId]);

  const effectiveActiveTabId = useMemo(() => {
    if (tabs.length === 0) return "";
    return tabs.some((t) => t.id === activeTabId) ? activeTabId : tabs[0].id;
  }, [tabs, activeTabId]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === effectiveActiveTabId) || null,
    [tabs, effectiveActiveTabId]
  );

  const createTab = useCallback(({ name, category = "Travel", currency = DEFAULT_CURRENCY, members = [] }) => {
    const cleanMembers = (members.length > 0 ? members : [{ name: "Member 1" }, { name: "Member 2" }]).map(
      (m, idx) => {
        const cleanName = String(m.name || `Member ${idx + 1}`).trim() || `Member ${idx + 1}`;
        return {
          id: m.id || `m_${Date.now()}_${idx}`,
          name: cleanName,
          color: m.color || AVATAR_COLORS[idx % AVATAR_COLORS.length],
          upiId: m.upiId || getMemberUpiId(cleanName) || ""
        };
      }
    );

    const newTab = {
      id: `tab_${Date.now()}`,
      name: String(name || "Untitled Tab").trim() || "Untitled Tab",
      category,
      currency,
      createdAt: new Date().toISOString(),
      members: cleanMembers,
      bills: [],
      recordedPayments: []
    };

    setTabs((prev) => [newTab, ...prev]);
    setActiveTabId(newTab.id);
    return newTab;
  }, []);

  const loadDemoTab = useCallback(() => {
    const demo = createDemoTripTab();
    setTabs((prev) => [demo, ...prev]);
    setActiveTabId(demo.id);
    return demo;
  }, []);

  const deleteTab = useCallback((tabId) => {
    setTabs((prev) => prev.filter((t) => t.id !== tabId));
  }, []);

  const addMemberToTab = useCallback((tabId, memberName) => {
    const clean = String(memberName || "").trim();
    if (!clean) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== tabId) return t;
        const alreadyExists = t.members.some(
          (m) => m.name.trim().toLowerCase() === clean.toLowerCase()
        );
        if (alreadyExists) return t;
        const nextMember = {
          id: `m_${Date.now()}`,
          name: clean,
          color: AVATAR_COLORS[t.members.length % AVATAR_COLORS.length],
          upiId: getMemberUpiId(clean) || ""
        };
        return { ...t, members: [...t.members, nextMember] };
      })
    );
  }, []);

  const updateMemberUpiId = useCallback((tabId, memberId, upiId) => {
    const cleanVpa = String(upiId || "").trim();
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== tabId) return t;
        return {
          ...t,
          members: (t.members || []).map((m) => {
            if (m.id !== memberId) return m;
            saveMemberUpiId(m.name, cleanVpa);
            return { ...m, upiId: cleanVpa };
          })
        };
      })
    );
  }, []);

  const addBillToTab = useCallback((tabId, billSnapshot) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? mergeBillIntoTab(t, billSnapshot) : t))
    );
    setActiveTabId(tabId);
  }, []);

  const removeBillFromTab = useCallback((tabId, billId) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId ? { ...t, bills: (t.bills || []).filter((b) => b.id !== billId) } : t
      )
    );
  }, []);

  const recordPayment = useCallback((tabId, { fromId, toId, amount, note = "" }) => {
    const numericAmount = Number(amount);
    if (!fromId || !toId || fromId === toId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return;
    }
    const payment = {
      id: `pay_${Date.now()}`,
      fromId,
      toId,
      amount: numericAmount,
      createdAt: new Date().toISOString(),
      note
    };
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? { ...t, recordedPayments: [payment, ...(t.recordedPayments || [])] }
          : t
      )
    );
  }, []);

  const undoRecordedPayment = useCallback((tabId, paymentId) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? { ...t, recordedPayments: (t.recordedPayments || []).filter((p) => p.id !== paymentId) }
          : t
      )
    );
  }, []);

  const importSharedTab = useCallback((sharedTab) => {
    if (!sharedTab || !sharedTab.id) return null;
    setTabs((prev) => {
      const exists = prev.some((t) => t.id === sharedTab.id);
      if (exists) {
        return prev;
      }
      return [sharedTab, ...prev];
    });
    setActiveTabId(sharedTab.id);
    return sharedTab;
  }, []);

  return {
    tabs,
    activeTabId: effectiveActiveTabId,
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
  };
}
