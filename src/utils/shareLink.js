import { AVATAR_COLORS, CURRENCIES, DEFAULT_CURRENCY } from "../constants/index.js";

/**
 * Utilities to encode and decode QuickSplit session state into a shareable deep-link.
 * Zero-backend, client-side UTF-8 + URL-safe Base64 encoding with optional deflate-raw compression.
 * Preserves backward compatibility with older unversioned v1 `#share=` hashes.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(base64Url) {
  let base64 = base64Url.trim().replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const VALID_SPLIT_MODES = new Set(["equal", "itemized", "shares", "percent", "exact"]);

function buildCompactPayload(state) {
  const resolvedMode = VALID_SPLIT_MODES.has(state.splitMode) ? state.splitMode : "equal";
  const payload = {
    v: 2,
    t: state.title || "Bill Split",
    cat: state.category || "Dining",
    cur: CURRENCIES[state.currency] ? state.currency : DEFAULT_CURRENCY,
    m: resolvedMode,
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
      s: i.sharedBy || [],
      ...(i.taxExempt ? { te: 1 } : {})
    }))
  };

  if (state.tipBasis === "pre-discount") {
    payload.tb = "pre-discount";
  }
  if (state.customSplitValues && typeof state.customSplitValues === "object" && Object.keys(state.customSplitValues).length > 0) {
    payload.cv = state.customSplitValues;
  }

  return payload;
}

function normalizeDecodedPayload(payload) {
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

  const parsedTip =
    payload.tip !== undefined && Number.isFinite(Number(payload.tip))
      ? Math.max(0, Number(payload.tip))
      : 15;

  return {
    version: payload.v || 1,
    title: payload.t || "Bill Split",
    category: payload.cat || "Dining",
    currency: CURRENCIES[payload.cur] ? payload.cur : DEFAULT_CURRENCY,
    splitMode: VALID_SPLIT_MODES.has(payload.m) ? payload.m : "equal",
    billInput: payload.b !== undefined && payload.b !== null ? String(payload.b) : "",
    tipPercent: parsedTip,
    tipBasis: payload.tb === "pre-discount" ? "pre-discount" : "post-discount",
    customSplitValues:
      payload.cv && typeof payload.cv === "object" && !Array.isArray(payload.cv)
        ? payload.cv
        : undefined,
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
          sharedBy: Array.isArray(i.s) ? i.s : [],
          taxExempt: Boolean(i.te)
        }))
      : undefined
  };
}

/**
 * Synchronous UTF-8 + URL-safe Base64 encoder (v2 schema).
 */
export function encodeSessionState(state) {
  try {
    const jsonStr = JSON.stringify(buildCompactPayload(state));
    return bytesToBase64Url(textEncoder.encode(jsonStr));
  } catch (err) {
    console.error("Failed to encode session state", err);
    return null;
  }
}

/**
 * Synchronous decoder handling both v2 UTF-8 Base64URL and legacy unversioned v1 `encodeURIComponent` links.
 */
export function decodeSessionState(encodedStr) {
  try {
    if (!encodedStr || typeof encodedStr !== "string") return null;
    const trimmed = encodedStr.trim();
    if (!trimmed || trimmed.startsWith("z2.")) return null;

    const bytes = base64UrlToBytes(trimmed);
    const decodedText = textDecoder.decode(bytes);
    const jsonStr = decodedText.startsWith("%")
      ? decodeURIComponent(decodedText)
      : decodedText;

    return normalizeDecodedPayload(JSON.parse(jsonStr));
  } catch (err) {
    console.warn("Failed to decode session state", err);
    return null;
  }
}

/**
 * Async compressed encoder using browser-native CompressionStream('deflate-raw') when available,
 * falling back to uncompressed Base64URL automatically.
 */
export async function encodeSessionStateAsync(state) {
  const jsonStr = JSON.stringify(buildCompactPayload(state));
  const rawBytes = textEncoder.encode(jsonStr);

  if (typeof CompressionStream === "function") {
    try {
      const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const compressedBytes = new Uint8Array(await new Response(stream).arrayBuffer());
      const compressedCode = `z2.${bytesToBase64Url(compressedBytes)}`;
      const uncompressedCode = bytesToBase64Url(rawBytes);
      return compressedCode.length < uncompressedCode.length ? compressedCode : uncompressedCode;
    } catch {
      return bytesToBase64Url(rawBytes);
    }
  }

  return bytesToBase64Url(rawBytes);
}

/**
 * Async decoder supporting `z2.` deflate-raw compressed hashes, uncompressed v2 hashes, and legacy v1 hashes.
 */
export async function decodeSessionStateAsync(encodedStr) {
  try {
    if (!encodedStr || typeof encodedStr !== "string") return null;
    const trimmed = encodedStr.trim();

    if (trimmed.startsWith("z2.") && typeof DecompressionStream === "function") {
      const compressedBytes = base64UrlToBytes(trimmed.slice(3));
      const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const decompressedText = await new Response(stream).text();
      return normalizeDecodedPayload(JSON.parse(decompressedText));
    }

    return decodeSessionState(trimmed);
  } catch (err) {
    console.warn("Failed to decode compressed session state", err);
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

export async function getShareableUrlAsync(state) {
  const code = await encodeSessionStateAsync(state);
  if (!code) return window.location.href;
  const url = new URL(window.location.href);
  url.hash = `share=${code}`;
  return url.toString();
}

function buildCompactTabPayload(tab) {
  return {
    tv: 2,
    id: tab.id,
    n: tab.name || "Shared Tab",
    cat: tab.category || "Travel",
    cur: CURRENCIES[tab.currency] ? tab.currency : DEFAULT_CURRENCY,
    ca: tab.createdAt || new Date().toISOString(),
    m: (tab.members || []).map((mem, idx) => ({
      id: mem.id,
      n: mem.name,
      c: mem.color || AVATAR_COLORS[idx % AVATAR_COLORS.length],
      u: mem.upiId || ""
    })),
    b: (tab.bills || []).map((bill) => ({
      id: bill.id,
      t: bill.title,
      cat: bill.category || "Dining",
      ca: bill.createdAt,
      cur: bill.currency || tab.currency || DEFAULT_CURRENCY,
      m: bill.mode || "equal",
      tot: Number(bill.total) || 0,
      pm: bill.payerMode === "multiple" ? "multiple" : "single",
      sp: bill.singlePayerId || "",
      bd: (bill.breakdown || []).map((br) => ({
        id: br.memberId,
        n: br.name,
        s: Number(br.share) || 0,
        p: Number(br.paid) || 0
      }))
    })),
    rp: (tab.recordedPayments || []).map((rp) => ({
      id: rp.id,
      f: rp.fromId,
      t: rp.toId,
      a: Number(rp.amount) || 0,
      ca: rp.createdAt,
      no: rp.note || ""
    }))
  };
}

function normalizeDecodedTabPayload(payload) {
  if (!payload || typeof payload !== "object" || !payload.n) return null;

  return {
    id: payload.id || `tab_${Date.now()}`,
    name: payload.n,
    category: payload.cat || "Travel",
    currency: CURRENCIES[payload.cur] ? payload.cur : DEFAULT_CURRENCY,
    createdAt: payload.ca || new Date().toISOString(),
    members: Array.isArray(payload.m)
      ? payload.m.map((mem, idx) => ({
          id: mem.id || `m_${idx + 1}`,
          name: mem.n || `Member ${idx + 1}`,
          color: mem.c || AVATAR_COLORS[idx % AVATAR_COLORS.length],
          upiId: mem.u || ""
        }))
      : [],
    bills: Array.isArray(payload.b)
      ? payload.b.map((bill, idx) => ({
          id: bill.id || `bill_${idx + 1}`,
          title: bill.t || "Bill",
          category: bill.cat || "Dining",
          createdAt: bill.ca || new Date().toISOString(),
          currency: CURRENCIES[bill.cur] ? bill.cur : DEFAULT_CURRENCY,
          mode: bill.m === "itemized" ? "itemized" : "equal",
          total: Number(bill.tot) || 0,
          payerMode: bill.pm === "multiple" ? "multiple" : "single",
          singlePayerId: bill.sp || "",
          breakdown: Array.isArray(bill.bd)
            ? bill.bd.map((br) => ({
                memberId: br.id,
                name: br.n,
                share: Number(br.s) || 0,
                paid: Number(br.p) || 0
              }))
            : []
        }))
      : [],
    recordedPayments: Array.isArray(payload.rp)
      ? payload.rp.map((rp, idx) => ({
          id: rp.id || `pay_${idx + 1}`,
          fromId: rp.f,
          toId: rp.t,
          amount: Number(rp.a) || 0,
          createdAt: rp.ca || new Date().toISOString(),
          note: rp.no || ""
        }))
      : []
  };
}

export function encodeTabState(tab) {
  try {
    const jsonStr = JSON.stringify(buildCompactTabPayload(tab));
    return bytesToBase64Url(textEncoder.encode(jsonStr));
  } catch (err) {
    console.error("Failed to encode tab state", err);
    return null;
  }
}

export function decodeTabState(encodedStr) {
  try {
    if (!encodedStr || typeof encodedStr !== "string") return null;
    const trimmed = encodedStr.trim();
    if (!trimmed || trimmed.startsWith("zt2.")) return null;

    const bytes = base64UrlToBytes(trimmed);
    const jsonStr = textDecoder.decode(bytes);
    return normalizeDecodedTabPayload(JSON.parse(jsonStr));
  } catch (err) {
    console.warn("Failed to decode tab state", err);
    return null;
  }
}

export async function encodeTabStateAsync(tab) {
  const jsonStr = JSON.stringify(buildCompactTabPayload(tab));
  const rawBytes = textEncoder.encode(jsonStr);

  if (typeof CompressionStream === "function") {
    try {
      const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const compressedBytes = new Uint8Array(await new Response(stream).arrayBuffer());
      const compressedCode = `zt2.${bytesToBase64Url(compressedBytes)}`;
      const uncompressedCode = bytesToBase64Url(rawBytes);
      return compressedCode.length < uncompressedCode.length ? compressedCode : uncompressedCode;
    } catch {
      return bytesToBase64Url(rawBytes);
    }
  }

  return bytesToBase64Url(rawBytes);
}

export async function decodeTabStateAsync(encodedStr) {
  try {
    if (!encodedStr || typeof encodedStr !== "string") return null;
    const trimmed = encodedStr.trim();

    if (trimmed.startsWith("zt2.") && typeof DecompressionStream === "function") {
      const compressedBytes = base64UrlToBytes(trimmed.slice(4));
      const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const decompressedText = await new Response(stream).text();
      return normalizeDecodedTabPayload(JSON.parse(decompressedText));
    }

    return decodeTabState(trimmed);
  } catch (err) {
    console.warn("Failed to decode compressed tab state", err);
    return null;
  }
}

export function getShareableTabUrl(tab) {
  const code = encodeTabState(tab);
  if (!code) return window.location.href;
  const url = new URL(window.location.href);
  url.hash = `tab=${code}`;
  return url.toString();
}

export async function getShareableTabUrlAsync(tab) {
  const code = await encodeTabStateAsync(tab);
  if (!code) return window.location.href;
  const url = new URL(window.location.href);
  url.hash = `tab=${code}`;
  return url.toString();
}
