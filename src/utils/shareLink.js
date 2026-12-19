import { AVATAR_COLORS, CURRENCIES, DEFAULT_CURRENCY } from "../constants/index.js";

/**
 * Utilities to encode and decode QuickSplit session state into a shareable deep-link.
 * Zero-backend, client-side URL compression using URI-safe Base64.
 * Preserves full backward compatibility with older unversioned `#share=` payloads.
 */

export function encodeSessionState(state) {
  try {
    const payload = {
      v: 2,
      t: state.title || "Bill Split",
      cat: state.category || "Dining",
      cur: CURRENCIES[state.currency] ? state.currency : DEFAULT_CURRENCY,
      m: state.splitMode === "itemized" ? "itemized" : "equal",
      b: state.billInput !== undefined && state.billInput !== null ? String(state.billInput) : "",
      tip: Number.isFinite(Number(state.tipPercent)) ? Number(state.tipPercent) : 15,
      ru: Boolean(state.roundUp),
      dVal: Number(state.discountVal) || 0,
      dType: state.discountType || "percent",
      tax: Number(state.taxPercent) || 0,
      pm: state.payerMode === "multiple" ? "multiple" : "single",
      sp: state.singlePayerId || "",
      fr: (state.friends || []).map((f) => ({
        id: f.id,
        n: f.name,
        c: f.color,
        p: Boolean(f.paid),
        pa: Number(f.paidAmount) || 0
      })),
      it: (state.items || []).map((i) => ({
        id: i.id,
        n: i.name,
        pr: i.price,
        s: i.sharedBy || []
      }))
    };

    const jsonStr = JSON.stringify(payload);
    return btoa(encodeURIComponent(jsonStr));
  } catch (err) {
    console.error("Failed to encode session state", err);
    return null;
  }
}

export function decodeSessionState(encodedStr) {
  try {
    if (!encodedStr || typeof encodedStr !== "string") return null;

    const cleanCode = encodedStr.trim().replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = decodeURIComponent(atob(cleanCode));
    const payload = JSON.parse(jsonStr);
    if (!payload || typeof payload !== "object") return null;

    const decodedFriends = Array.isArray(payload.fr)
      ? payload.fr.map((f, idx) => ({
          id: f.id || `p_${idx + 1}`,
          name: f.n || `Friend ${idx + 1}`,
          color: f.c || AVATAR_COLORS[idx % AVATAR_COLORS.length],
          paid: Boolean(f.p),
          paidAmount: Number(f.pa) || 0
        }))
      : undefined;

    const inferredSinglePayer =
      decodedFriends && decodedFriends.length > 0 ? decodedFriends[0].id : undefined;

    // Infer multiple mode on older unversioned links if multiple distinct paid amounts exist
    const hasExplicitMultiPayments =
      !payload.pm &&
      Array.isArray(decodedFriends) &&
      decodedFriends.filter((f) => f.paidAmount > 0).length > 1;

    const resolvedPayerMode =
      payload.pm === "multiple" || hasExplicitMultiPayments ? "multiple" : "single";

    const validSinglePayerId =
      payload.sp && Array.isArray(decodedFriends) && decodedFriends.some((f) => f.id === payload.sp)
        ? payload.sp
        : inferredSinglePayer;

    const parsedTip = payload.tip !== undefined && Number.isFinite(Number(payload.tip))
      ? Math.max(0, Number(payload.tip))
      : 15;

    return {
      title: payload.t || "Bill Split",
      category: payload.cat || "Dining",
      currency: CURRENCIES[payload.cur] ? payload.cur : DEFAULT_CURRENCY,
      splitMode: payload.m === "itemized" ? "itemized" : "equal",
      billInput: payload.b !== undefined && payload.b !== null ? String(payload.b) : "",
      tipPercent: parsedTip,
      roundUp: Boolean(payload.ru),
      discountVal: Number(payload.dVal) || 0,
      discountType: payload.dType === "amount" || payload.dType === "flat" ? payload.dType : "percent",
      taxPercent: Number(payload.tax) || 0,
      payerMode: resolvedPayerMode,
      singlePayerId: validSinglePayerId,
      friends: decodedFriends,
      items: Array.isArray(payload.it)
        ? payload.it.map((i, idx) => ({
            id: i.id || `item_${idx + 1}`,
            name: i.n || `Item ${idx + 1}`,
            price: String(i.pr !== undefined && i.pr !== null ? i.pr : "0"),
            sharedBy: Array.isArray(i.s) ? i.s : []
          }))
        : undefined
    };
  } catch (err) {
    console.warn("Failed to decode session state", err);
    return null;
  }
}

export function getShareableUrl(state) {
  const code = encodeSessionState(state);
  if (!code) return window.location.href;
  const url = new URL(window.location.href);
  url.hash = `share=${code}`;
  return url.toString();
}
