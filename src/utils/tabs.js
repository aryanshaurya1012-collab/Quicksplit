import { AVATAR_COLORS, CURRENCIES, DEFAULT_CURRENCY } from "../constants/index.js";
import { roundCurrency, reconcileAmountsByLargestRemainder } from "./math.js";
import { calculateSettlements } from "./settlement.js";
import { formatCurrency } from "./currency.js";
import { downloadCsvRows } from "./csv.js";

export const TAB_CATEGORIES = ["Travel", "Flatmates", "Dining", "Office", "Event"];

function normalizeName(name) {
  return String(name || "").trim().toLowerCase();
}

/**
 * Resolves a bill breakdown participant to a canonical tab member (by memberId first,
 * then case-insensitive normalized name fallback), creating a virtual entry if absent.
 */
function resolveCanonicalMember(entry, membersById, membersByName, extraMembers) {
  if (entry.memberId && membersById.has(entry.memberId)) {
    return membersById.get(entry.memberId);
  }
  const key = normalizeName(entry.name);
  if (key && membersByName.has(key)) {
    return membersByName.get(key);
  }

  const fallbackId = entry.memberId || `m_${key || extraMembers.size + 1}`;
  if (!extraMembers.has(fallbackId)) {
    extraMembers.set(fallbackId, {
      id: fallbackId,
      name: entry.name || "Member",
      color: AVATAR_COLORS[(membersById.size + extraMembers.size) % AVATAR_COLORS.length]
    });
  }
  return extraMembers.get(fallbackId);
}

/**
 * Aggregates all bills and recorded payments in a Tab to produce exact cent-reconciled
 * member balances and the single minimum set of transfers needed to settle the entire tab.
 */
export function aggregateTabBalances(tab) {
  if (!tab || typeof tab !== "object") {
    return {
      totalSpent: 0,
      billCount: 0,
      memberStats: [],
      settlements: [],
      isFullySettled: true
    };
  }

  const canonicalMembers = Array.isArray(tab.members) ? tab.members : [];
  const bills = Array.isArray(tab.bills) ? tab.bills : [];
  const recordedPayments = Array.isArray(tab.recordedPayments) ? tab.recordedPayments : [];
  const currency = CURRENCIES[tab.currency] ? tab.currency : DEFAULT_CURRENCY;

  const membersById = new Map();
  const membersByName = new Map();
  const statsMap = new Map();

  const ensureStatEntry = (member) => {
    if (!statsMap.has(member.id)) {
      statsMap.set(member.id, {
        id: member.id,
        name: member.name,
        color: member.color || AVATAR_COLORS[statsMap.size % AVATAR_COLORS.length],
        upiId: member.upiId || "",
        billShare: 0,
        billPaid: 0,
        repaidOut: 0,
        repaidIn: 0,
        totalShare: 0,
        totalPaid: 0,
        netBalance: 0
      });
    }
    return statsMap.get(member.id);
  };

  canonicalMembers.forEach((m) => {
    membersById.set(m.id, m);
    const key = normalizeName(m.name);
    if (key && !membersByName.has(key)) {
      membersByName.set(key, m);
    }
    ensureStatEntry(m);
  });

  const extraMembers = new Map();
  let totalSpent = 0;

  bills.forEach((bill) => {
    const billTotal = roundCurrency(Number(bill.total) || 0);
    totalSpent = roundCurrency(totalSpent + billTotal);

    const breakdown = Array.isArray(bill.breakdown) ? bill.breakdown : [];
    breakdown.forEach((entry) => {
      const target = resolveCanonicalMember(entry, membersById, membersByName, extraMembers);
      const stat = ensureStatEntry(target);
      stat.billShare = roundCurrency(stat.billShare + (Number(entry.share) || 0));
      stat.billPaid = roundCurrency(stat.billPaid + (Number(entry.paid) || 0));
    });
  });

  recordedPayments.forEach((payment) => {
    const amt = roundCurrency(Number(payment.amount) || 0);
    if (amt <= 0) return;

    const fromStat = statsMap.get(payment.fromId);
    const toStat = statsMap.get(payment.toId);
    if (fromStat && toStat && fromStat.id !== toStat.id) {
      fromStat.repaidOut = roundCurrency(fromStat.repaidOut + amt);
      toStat.repaidIn = roundCurrency(toStat.repaidIn + amt);
    }
  });

  const memberStats = Array.from(statsMap.values()).map((stat) => {
    const effectivePaid = roundCurrency(stat.billPaid + stat.repaidOut - stat.repaidIn);
    const netBalance = roundCurrency(effectivePaid - stat.billShare);
    return {
      ...stat,
      totalShare: stat.billShare,
      totalPaid: effectivePaid,
      netBalance
    };
  });

  const settlementInput = memberStats.map((m) => ({
    id: m.id,
    name: m.name,
    totalShare: m.totalShare,
    paidAmount: m.totalPaid
  }));

  const settlements = calculateSettlements(settlementInput, currency);

  return {
    totalSpent,
    billCount: bills.length,
    memberStats,
    settlements,
    isFullySettled: settlements.length === 0
  };
}

/**
 * Merges a new bill snapshot into a tab, auto-syncing any new participants into `tab.members`.
 */
export function mergeBillIntoTab(tab, billSnapshot) {
  const existingMembers = Array.isArray(tab.members) ? [...tab.members] : [];
  const byId = new Map(existingMembers.map((m) => [m.id, m]));
  const byName = new Map(
    existingMembers.map((m) => [normalizeName(m.name), m]).filter(([k]) => Boolean(k))
  );

  const normalizedBreakdown = (billSnapshot.breakdown || []).map((entry) => {
    let member = entry.memberId && byId.get(entry.memberId);
    const norm = normalizeName(entry.name);
    if (!member && norm) {
      member = byName.get(norm);
    }

    if (!member) {
      member = {
        id: entry.memberId || `m_${Date.now()}_${existingMembers.length}`,
        name: entry.name || `Member ${existingMembers.length + 1}`,
        color: entry.color || AVATAR_COLORS[existingMembers.length % AVATAR_COLORS.length]
      };
      existingMembers.push(member);
      byId.set(member.id, member);
      if (norm) byName.set(norm, member);
    }

    return {
      memberId: member.id,
      name: member.name,
      share: roundCurrency(Number(entry.share) || 0),
      paid: roundCurrency(Number(entry.paid) || 0)
    };
  });

  let mappedSinglePayerId = billSnapshot.singlePayerId;
  if (billSnapshot.payerMode === "single" && mappedSinglePayerId && !byId.has(mappedSinglePayerId)) {
    const originalEntry = (billSnapshot.breakdown || []).find((e) => e.memberId === mappedSinglePayerId);
    const matched = originalEntry ? byName.get(normalizeName(originalEntry.name)) : null;
    if (matched) mappedSinglePayerId = matched.id;
  }

  const nextBill = {
    ...billSnapshot,
    id: billSnapshot.id || `bill_${Date.now()}`,
    createdAt: billSnapshot.createdAt || new Date().toISOString(),
    singlePayerId: mappedSinglePayerId,
    breakdown: normalizedBreakdown
  };

  return {
    ...tab,
    members: existingMembers,
    bills: [nextBill, ...(tab.bills || [])]
  };
}

/**
 * Builds a tab bill snapshot from the active Calculator workspace state.
 */
export function createBillSnapshotFromWorkspace({
  sessionTitle,
  sessionCategory,
  currency,
  splitMode,
  activeSplit,
  partyWithShares,
  payerMode,
  singlePayerId
}) {
  return {
    id: `bill_${Date.now()}`,
    title: sessionTitle || "Bill Split",
    category: sessionCategory || "Dining",
    createdAt: new Date().toISOString(),
    currency: CURRENCIES[currency] ? currency : DEFAULT_CURRENCY,
    mode: splitMode === "itemized" ? "itemized" : "equal",
    total: roundCurrency(Number(activeSplit?.total) || 0),
    payerMode: payerMode === "multiple" ? "multiple" : "single",
    singlePayerId: singlePayerId || partyWithShares[0]?.id || "",
    breakdown: (partyWithShares || []).map((f) => ({
      memberId: f.id,
      name: f.name,
      color: f.color,
      share: roundCurrency(Number(f.totalShare) || 0),
      paid: roundCurrency(Number(f.paidAmount) || 0)
    }))
  };
}

/**
 * Converts a saved History entry into a Tab bill snapshot cleanly (handling legacy history schemas).
 */
export function createBillSnapshotFromHistory(item) {
  const total = roundCurrency(Number(item.total) || 0);
  const friends = Array.isArray(item.friends) && item.friends.length > 0
    ? item.friends
    : [{ id: "p1", name: "Member 1", color: AVATAR_COLORS[0] }];

  const mode = item.mode || item.splitMode || "equal";
  const payerMode = item.payerMode === "multiple" ? "multiple" : "single";
  const singlePayerId =
    item.singlePayerId && friends.some((f) => f.id === item.singlePayerId)
      ? item.singlePayerId
      : friends[0].id;

  const shares = reconcileAmountsByLargestRemainder(
    friends.map(() => total / friends.length),
    total
  );

  const breakdown = friends.map((f, idx) => {
    const share = shares[idx] ?? 0;
    const paid =
      payerMode === "single"
        ? f.id === singlePayerId
          ? total
          : 0
        : roundCurrency(Number(f.paidAmount) || 0);
    return {
      memberId: f.id,
      name: f.name,
      color: f.color,
      share,
      paid
    };
  });

  return {
    id: `bill_${item.id || Date.now()}`,
    title: item.title || "Saved Bill",
    category: item.category || "Dining",
    createdAt: item.timestamp || new Date().toISOString(),
    currency: CURRENCIES[item.currency] ? item.currency : DEFAULT_CURRENCY,
    mode,
    total,
    payerMode,
    singlePayerId,
    breakdown
  };
}

/**
 * Pre-built 4-bill demo trip ("Goa Weekend") for immediate exploration.
 */
export function createDemoTripTab() {
  const members = [
    { id: "m1", name: "Alex", color: "#e05332" },
    { id: "m2", name: "Maya", color: "#0d9488" },
    { id: "m3", name: "Jordan", color: "#d97706" },
    { id: "m4", name: "Sam", color: "#2563eb" }
  ];

  const bills = [
    {
      id: "demo_b1",
      title: "Beach Shack Seafood Dinner",
      category: "Dining",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      currency: "INR",
      mode: "equal",
      total: 3200,
      payerMode: "single",
      singlePayerId: "m1",
      breakdown: [
        { memberId: "m1", name: "Alex", share: 800, paid: 3200 },
        { memberId: "m2", name: "Maya", share: 800, paid: 0 },
        { memberId: "m3", name: "Jordan", share: 800, paid: 0 },
        { memberId: "m4", name: "Sam", share: 800, paid: 0 }
      ]
    },
    {
      id: "demo_b2",
      title: "Scooter Rentals & Fuel",
      category: "Travel",
      createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString(),
      currency: "INR",
      mode: "equal",
      total: 1800,
      payerMode: "single",
      singlePayerId: "m2",
      breakdown: [
        { memberId: "m1", name: "Alex", share: 450, paid: 0 },
        { memberId: "m2", name: "Maya", share: 450, paid: 1800 },
        { memberId: "m3", name: "Jordan", share: 450, paid: 0 },
        { memberId: "m4", name: "Sam", share: 450, paid: 0 }
      ]
    },
    {
      id: "demo_b3",
      title: "Villa Breakfast & Groceries",
      category: "Flatmates",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      currency: "INR",
      mode: "itemized",
      total: 1400,
      payerMode: "single",
      singlePayerId: "m3",
      breakdown: [
        { memberId: "m1", name: "Alex", share: 300, paid: 0 },
        { memberId: "m2", name: "Maya", share: 300, paid: 0 },
        { memberId: "m3", name: "Jordan", share: 400, paid: 1400 },
        { memberId: "m4", name: "Sam", share: 400, paid: 0 }
      ]
    },
    {
      id: "demo_b4",
      title: "Sunset Ferry & Water Sports",
      category: "Event",
      createdAt: new Date().toISOString(),
      currency: "INR",
      mode: "equal",
      total: 2400,
      payerMode: "multiple",
      singlePayerId: "m1",
      breakdown: [
        { memberId: "m1", name: "Alex", share: 600, paid: 400 },
        { memberId: "m2", name: "Maya", share: 600, paid: 0 },
        { memberId: "m3", name: "Jordan", share: 600, paid: 0 },
        { memberId: "m4", name: "Sam", share: 600, paid: 2000 }
      ]
    }
  ];

  return {
    id: `tab_demo_${Date.now()}`,
    name: "Goa Weekend",
    category: "Travel",
    currency: "INR",
    createdAt: new Date().toISOString(),
    members,
    bills,
    recordedPayments: []
  };
}

/**
 * Generates a crisp monospace WhatsApp/Slack trip settlement report.
 */
export function buildTabWhatsAppSummary(tab, summary) {
  const currency = CURRENCIES[tab.currency] ? tab.currency : DEFAULT_CURRENCY;
  const lines = [
    `🧳 *QuickSplit Pro — ${tab.name} (${tab.category})*`,
    `🧾 Bills Logged: ${summary.billCount} | Total Spent: ${formatCurrency(summary.totalSpent, currency)}`,
    `──────────────────────────────`,
    `👥 *Member Balances (Paid vs. Fair Share):*`
  ];

  summary.memberStats.forEach((m) => {
    const sign = m.netBalance > 0.01 ? "+" : m.netBalance < -0.01 ? "-" : "";
    const status =
      m.netBalance > 0.01
        ? `Gets ${sign}${formatCurrency(m.netBalance, currency)}`
        : m.netBalance < -0.01
        ? `Owes ${sign}${formatCurrency(Math.abs(m.netBalance), currency)}`
        : "Settled ✓";
    lines.push(
      `• ${m.name}: Paid ${formatCurrency(m.totalPaid, currency)} / Share ${formatCurrency(m.totalShare, currency)} (${status})`
    );
  });

  lines.push(`──────────────────────────────`);

  if (summary.settlements.length === 0) {
    lines.push(`✅ *All settled up! No transfers needed.*`);
  } else {
    lines.push(`🤝 *Who Pays Whom (${summary.settlements.length} transfers):*`);
    summary.settlements.forEach((s, idx) => {
      lines.push(`${idx + 1}. ${s.from} ➔ ${s.to}: ${s.formatted}`);
    });
  }

  lines.push(`──────────────────────────────`, `_Calculated offline with QuickSplit Pro_`);
  return lines.join("\n");
}

/**
 * Exports all bills in the Tab plus the final net balance matrix to CSV.
 */
export function exportTabToCSV(tab, summary) {
  const currency = CURRENCIES[tab.currency] ? tab.currency : DEFAULT_CURRENCY;
  const rows = [
    [`QuickSplit Pro Tab Ledger: ${tab.name}`],
    ["Category", tab.category],
    ["Currency", currency],
    ["Total Spent", summary.totalSpent],
    ["Bills Count", summary.billCount],
    [],
    ["--- BILLS IN TAB ---"],
    ["Bill Title", "Category", "Date", "Mode", "Total", "Payer Mode", "Member Breakdown"]
  ];

  (tab.bills || []).forEach((b) => {
    const details = (b.breakdown || [])
      .map((m) => `${m.name}: Share ${m.share} / Paid ${m.paid}`)
      .join("; ");
    rows.push([
      b.title,
      b.category,
      new Date(b.createdAt).toLocaleDateString(),
      b.mode,
      b.total,
      b.payerMode,
      details
    ]);
  });

  rows.push([]);
  rows.push(["--- FINAL MEMBER NET BALANCES ---"]);
  rows.push(["Member", "Total Paid (Net)", "Total Fair Share", "Net Balance"]);
  summary.memberStats.forEach((m) => {
    rows.push([m.name, m.totalPaid, m.totalShare, m.netBalance]);
  });

  rows.push([]);
  rows.push(["--- OPTIMAL SETTLEMENT TRANSFERS ---"]);
  rows.push(["From", "To", "Amount"]);
  summary.settlements.forEach((s) => {
    rows.push([s.from, s.to, s.amount]);
  });

  const safeName = String(tab.name || "Tab").replace(/[^a-zA-Z0-9_-]+/g, "-");
  downloadCsvRows(rows, `QuickSplit-${safeName}-${Date.now()}.csv`);
}
