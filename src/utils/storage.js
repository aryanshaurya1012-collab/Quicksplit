/**
 * Safe client-side localStorage wrappers and history serialization helpers.
 */

export function readStorage(key, fallback = null) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const value = window.localStorage.getItem(key);
    return value !== null ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function readJsonStorage(key, fallback = null) {
  const raw = readStorage(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJsonStorage(key, value) {
  try {
    return writeStorage(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

export function createHistoryEntry({
  sessionTitle,
  sessionCategory,
  splitMode,
  activeSplit,
  discountVal,
  discountType,
  taxPercent,
  tipBasis = "post-discount",
  customSplitValues = {},
  currency,
  items,
  friends,
  payerMode,
  singlePayerId
}) {
  return {
    id: String(Date.now()),
    title: sessionTitle,
    category: sessionCategory,
    mode: splitMode,
    bill: activeSplit.bill,
    discountVal,
    discountType,
    discountAmount: activeSplit.discountAmount,
    taxPercent,
    taxAmount: activeSplit.taxAmount,
    tipPercent: activeSplit.tipPercent,
    tipAmount: activeSplit.tipAmount,
    tipBasis,
    customSplitValues:
      splitMode === "shares" || splitMode === "percent" || splitMode === "exact"
        ? customSplitValues
        : undefined,
    total: activeSplit.total,
    people: friends.length,
    perPerson: activeSplit.perPerson,
    isRounded: activeSplit.isRounded,
    currency,
    payerMode,
    singlePayerId,
    items: splitMode === "itemized" ? items : undefined,
    friends: friends.map((f) => ({
      id: f.id,
      name: f.name,
      color: f.color,
      paid: Boolean(f.paid),
      paidAmount: Number(f.paidAmount) || 0
    })),
    timestamp: new Date().toISOString()
  };
}
