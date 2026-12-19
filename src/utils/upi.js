import { readJsonStorage, writeJsonStorage } from "./storage.js";

export const UPI_DIRECTORY_STORAGE_KEY = "quicksplit-upi-directory";
const VPA_REGEX = /^[^\s@]+@[^\s@]+$/;

export function normalizeUpiMemberKey(memberName) {
  return String(memberName || "").trim().toLowerCase();
}

export function isValidUpiId(upiId) {
  const clean = String(upiId || "").trim();
  return VPA_REGEX.test(clean);
}

/**
 * Loads the persisted member-name -> UPI ID directory from localStorage.
 * @returns {Record<string, string>}
 */
export function loadUpiDirectory() {
  const stored = readJsonStorage(UPI_DIRECTORY_STORAGE_KEY, {});
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
}

/**
 * Reads a saved UPI ID for a given member name (case-insensitive).
 * @param {string} memberName
 * @returns {string}
 */
export function getMemberUpiId(memberName) {
  const key = normalizeUpiMemberKey(memberName);
  if (!key) return "";
  const dir = loadUpiDirectory();
  return typeof dir[key] === "string" ? dir[key] : "";
}

/**
 * Persists (or clears when empty) a member's UPI ID in localStorage.
 * @param {string} memberName
 * @param {string} upiId
 * @returns {Record<string, string>}
 */
export function saveMemberUpiId(memberName, upiId) {
  const key = normalizeUpiMemberKey(memberName);
  const dir = loadUpiDirectory();
  if (!key) return dir;

  const clean = String(upiId || "").trim();
  const nextDir = { ...dir };
  if (clean) {
    nextDir[key] = clean;
  } else {
    delete nextDir[key];
  }
  writeJsonStorage(UPI_DIRECTORY_STORAGE_KEY, nextDir);
  return nextDir;
}

/**
 * Builds an RFC-safe `upi://pay` deep-link URI for INR payments.
 * Returns "" if the VPA is invalid/empty, amount <= 0, or currency !== "INR".
 */
export function buildUpiPaymentUri({
  upiId,
  payeeName = "QuickSplit",
  amount,
  note = "QuickSplit Pro bill share",
  currency = "INR"
}) {
  if (currency !== "INR") return "";

  const cleanVpa = String(upiId || "").trim();
  if (!isValidUpiId(cleanVpa)) return "";

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return "";

  const cleanPayee = String(payeeName || "QuickSplit").trim() || "QuickSplit";
  const cleanNote = String(note || "QuickSplit Pro bill share").trim() || "QuickSplit Pro bill share";

  return (
    `upi://pay?pa=${encodeURIComponent(cleanVpa)}` +
    `&pn=${encodeURIComponent(cleanPayee)}` +
    `&am=${numericAmount.toFixed(2)}` +
    `&cu=INR` +
    `&tn=${encodeURIComponent(cleanNote)}`
  );
}

/**
 * Generates a crisp 1-tap WhatsApp / chat payment nudge for a specific transfer.
 */
export function buildPaymentNudgeText({
  fromName,
  toName,
  amountFormatted,
  upiId = "",
  sessionTitle = "our bill split"
}) {
  const debtor = String(fromName || "Hey").trim() || "Hey";
  const creditor = String(toName || "me").trim() || "me";
  const billLabel = String(sessionTitle || "our bill split").trim() || "our bill split";
  const cleanVpa = String(upiId || "").trim();
  const vpaPart = cleanVpa ? ` via UPI (${cleanVpa})` : "";

  return `Hi ${debtor}, quick reminder for "${billLabel}": please send ${amountFormatted} to ${creditor}${vpaPart}. Thanks!`;
}
