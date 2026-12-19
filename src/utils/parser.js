import { roundCurrency } from "./math.js";

/**
 * Smart Receipt, Delivery App & OCR Thermal Receipt Parser.
 * Normalizes noisy OCR text, handles multi-column thermal layouts (`Qty Item Rate Amount`),
 * detects split GST/VAT components, delivery/restaurant fees, discounts, and reconciles
 * parsed totals against the printed Grand Total.
 */

const DIVIDER_OR_HEADER_REGEX =
  /^(?:[=-_#*~]{3,}|thank\s*you.*|visit\s*again.*|tax\s*invoice.*|gstin\b.*|fssai\b.*|(?:bill|inv|invoice|order|kot|receipt|table|tbl)\s*(?:no|number|#|id)?\s*[:.-]?.*|(?:ph|phone|tel|mob|mobile)\s*[:.-]?.*|(?:date|time|cashier|server|waiter)\s*[:.-]?.*|powered\s+by.*)$/i;
const SUBTOTAL_REGEX = /^(?:sub\s*total|item\s*total|food\s*total|net\s*amount|taxable\s*(?:value|amount))\b/i;
const GRAND_TOTAL_REGEX =
  /^(?:grand\s*total|net\s*payable|total\s*payable|net\s*total|total\s*amount|total\s*due|amount\s*payable|amount\s*due|balance\s*due|bill\s*total|final\s*total|to\s*pay|total)\b/i;
const TAX_LINE_REGEX = /^(?:cgst|sgst|igst|utgst|gst|vat|sales\s*tax|service\s*tax|tax)\b/i;
const FEE_LINE_REGEX =
  /^(?:delivery(?:\s+fee|\s+charges?)?|packaging(?:\s+fee|\s+charges?)?|packing\s+(?:fee|charges?)|restaurant\s+(?:packaging\s+)?charges?|platform\s+fee|convenience\s+fee|service\s+charge|handling\s+fee|small\s+cart\s+fee|surge\s+fee|container\s+charges?)\b/i;
const DISCOUNT_LINE_REGEX =
  /^(?:discount|coupon(?:\s+discount)?|promo(?:\s*code|\s+discount)?|offer|voucher|savings|cashback|instant\s+discount)\b/i;

const CURRENCY_TOKEN_REGEX = /(?:rs\.?|inr|[$₹€£])/i;

function normalizeOcrLine(rawLine) {
  return rawLine
    .replace(/[|[\]]+/g, " ")
    .replace(/(\d)\s*\.\s+(\d{1,2})\b/g, "$1.$2")
    .replace(/(\d)\s+\.\s*(\d{1,2})\b/g, "$1.$2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseLocaleMoney(rawNumStr) {
  if (!rawNumStr) return NaN;
  const trimmed = rawNumStr.trim();
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(trimmed)) {
    return parseFloat(trimmed.replace(/,/g, ""));
  }
  return parseFloat(trimmed.replace(",", "."));
}

function extractTrailingMoney(line) {
  const match = line.match(
    /(\(?[-+]?\s*(?:(?:rs\.?|inr|[$₹€£])\s*)?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:(?:rs\.?|inr|[$₹€£]))?\)?)$/i
  );
  if (!match) return null;

  const fullToken = match[1];
  const numericValue = parseLocaleMoney(match[2]);
  if (!Number.isFinite(numericValue) || numericValue <= 0) return null;

  const isNegative =
    fullToken.includes("-") || (fullToken.startsWith("(") && fullToken.endsWith(")"));
  const prefixText = line
    .slice(0, match.index)
    .trim()
    .replace(new RegExp(`[-.:_=]+$`), "")
    .replace(new RegExp(`\\s*${CURRENCY_TOKEN_REGEX.source}$`, "i"), "")
    .trim();

  return {
    amount: numericValue,
    isNegative,
    prefixText,
  };
}

function extractQuantityAndName(text) {
  const qtyMatch = text.match(/^(\d+)\s*(?:[xX*]|\b)\s*(.+)/);
  if (qtyMatch) {
    const parsedQty = parseInt(qtyMatch[1], 10);
    if (parsedQty > 0 && parsedQty <= 50) {
      return { qty: parsedQty, name: qtyMatch[2].trim() };
    }
  }
  return { qty: 1, name: text };
}

function cleanItemName(name) {
  return name
    .replace(/^[-*•>#]+\s*/, "")
    .replace(/\s+(?:rs\.?|inr|[$₹€£])$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseLineAsItem(line, index, friendIds, extracted) {
  const { amount, prefixText } = extracted;

  // Case A: "2x Burger @ 150 = 300" -> prefixText ends with "@ 150"
  const explicitUnitBeforeTotal = prefixText.match(
    /^(.*?)\s*@\s*(?:(?:rs\.?|inr|[$₹€£])\s*)?\d+(?:[.,]\d{1,2})?$/i
  );
  // Case B: "2x Burger @ 150" -> extracted amount IS the unit price
  const endsWithAtSign = /@$/.test(prefixText);

  let cleanPart = prefixText;
  let finalPrice = amount;

  if (explicitUnitBeforeTotal) {
    cleanPart = explicitUnitBeforeTotal[1].trim();
  } else if (endsWithAtSign) {
    cleanPart = prefixText.replace(/@$/, "").trim();
  }

  cleanPart = cleanPart.replace(/^[-*•>#]\s*/, "").trim();
  let { qty, name } = extractQuantityAndName(cleanPart);
  let matchedItemQtyRate = false;

  // Case C1: Multi-column thermal layout "Item Qty Rate Amount" (e.g. "Butter Naan 2 60.00 120.00" or "Paneer Tikka 1 320.00 320.00")
  if (!explicitUnitBeforeTotal && !endsWithAtSign && qty === 1) {
    const itemQtyRateMatch = name.match(
      /^(.*[a-zA-Z].*?)\s+(\d+)\s*[xX*]?\s+(?:(?:rs\.?|inr|[$₹€£])\s*)?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)$/i
    );
    if (itemQtyRateMatch) {
      const middleQty = parseInt(itemQtyRateMatch[2], 10);
      const middleRate = parseLocaleMoney(itemQtyRateMatch[3]);
      if (
        middleQty >= 1 &&
        middleQty <= 50 &&
        Number.isFinite(middleRate) &&
        middleRate > 0 &&
        Math.abs(middleQty * middleRate - amount) <= 1
      ) {
        qty = middleQty;
        name = itemQtyRateMatch[1].trim();
        matchedItemQtyRate = true;
      }
    }
  }

  // Case C2: Multi-column thermal layout "Qty Item Rate Amount" (e.g. "2 Butter Naan 60.00 120.00")
  if (!explicitUnitBeforeTotal && !endsWithAtSign && !matchedItemQtyRate) {
    const trailingRateMatch = name.match(
      /^(.*\S)\s+(?:(?:rs\.?|inr|[$₹€£])\s*)?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)$/i
    );
    if (trailingRateMatch) {
      const rateVal = parseLocaleMoney(trailingRateMatch[2]);
      if (Number.isFinite(rateVal) && rateVal > 0 && Math.abs(rateVal * qty - amount) <= 1) {
        name = trailingRateMatch[1].trim();
      }
    }
  }

  name = cleanItemName(name);
  if (!name || !/[a-zA-Z]/.test(name)) return null;

  if (endsWithAtSign && !explicitUnitBeforeTotal && qty > 1) {
    finalPrice = roundCurrency(amount * qty);
  }

  return {
    id: `item_parsed_${Date.now()}_${index}`,
    name: qty > 1 ? `${name} (x${qty})` : name,
    price: String(roundCurrency(finalPrice)),
    sharedBy: [...friendIds],
  };
}

function classifyTaxLine(prefixText, amount, breakdown) {
  const lower = prefixText.toLowerCase();
  if (lower.startsWith("cgst")) {
    breakdown.cgst = roundCurrency(breakdown.cgst + amount);
  } else if (lower.startsWith("sgst") || lower.startsWith("utgst")) {
    breakdown.sgst = roundCurrency(breakdown.sgst + amount);
  } else if (lower.startsWith("igst")) {
    breakdown.igst = roundCurrency(breakdown.igst + amount);
  } else if (lower.startsWith("gst")) {
    breakdown.gst = roundCurrency(breakdown.gst + amount);
  } else if (lower.startsWith("vat")) {
    breakdown.vat = roundCurrency(breakdown.vat + amount);
  } else if (lower.startsWith("sales tax") || lower.startsWith("service tax")) {
    breakdown.salesTax = roundCurrency(breakdown.salesTax + amount);
  } else {
    breakdown.otherTax = roundCurrency(breakdown.otherTax + amount);
  }
}

/**
 * Rich receipt parser returning line items, fees, split GST/VAT breakdown,
 * discounts, printed grand total, and mathematical reconciliation status.
 */
export function parseReceiptDetails(rawText, defaultFriends = []) {
  const emptyBreakdown = {
    cgst: 0,
    sgst: 0,
    igst: 0,
    gst: 0,
    vat: 0,
    salesTax: 0,
    otherTax: 0,
    totalTax: 0,
    taxPercent: 0,
  };

  const emptyResult = {
    items: [],
    fees: [],
    taxAmount: 0,
    taxPercent: 0,
    taxBreakdown: emptyBreakdown,
    discountAmount: 0,
    detectedTotal: 0,
    reconciliation: {
      detectedTotal: 0,
      calculatedTotal: 0,
      itemsSubtotal: 0,
      feesSubtotal: 0,
      delta: 0,
      status: "unknown",
    },
  };

  if (!rawText || typeof rawText !== "string") {
    return emptyResult;
  }

  const lines = rawText
    .split(/\r?\n/)
    .map(normalizeOcrLine)
    .filter(Boolean);
  const friendIds = Array.isArray(defaultFriends) ? defaultFriends.map((f) => f.id) : [];

  const items = [];
  const fees = [];
  const taxBreakdown = { ...emptyBreakdown };
  let taxAmount = 0;
  let explicitTaxPercent = 0;
  let discountAmount = 0;
  let detectedTotal = 0;

  lines.forEach((line, index) => {
    if (DIVIDER_OR_HEADER_REGEX.test(line)) return;

    const extracted = extractTrailingMoney(line);
    if (!extracted) return;

    const { amount, isNegative, prefixText } = extracted;
    if (!prefixText) return;

    if (SUBTOTAL_REGEX.test(prefixText)) {
      return;
    }

    if (GRAND_TOTAL_REGEX.test(prefixText)) {
      detectedTotal = roundCurrency(amount);
      return;
    }

    if (TAX_LINE_REGEX.test(prefixText)) {
      taxAmount = roundCurrency(taxAmount + amount);
      classifyTaxLine(prefixText, amount, taxBreakdown);
      const pctMatch = prefixText.match(/(\d+(?:\.\d+)?)\s*%/);
      if (pctMatch) {
        explicitTaxPercent = roundCurrency(explicitTaxPercent + parseFloat(pctMatch[1]));
      }
      return;
    }

    if (DISCOUNT_LINE_REGEX.test(prefixText) || isNegative) {
      discountAmount = roundCurrency(discountAmount + amount);
      return;
    }

    if (FEE_LINE_REGEX.test(prefixText)) {
      fees.push({
        id: `fee_parsed_${Date.now()}_${index}`,
        name: cleanItemName(prefixText),
        price: String(roundCurrency(amount)),
        sharedBy: [...friendIds],
        isFee: true,
      });
      return;
    }

    const item = parseLineAsItem(line, index, friendIds, extracted);
    if (item) {
      items.push(item);
    }
  });

  const itemsSubtotal = roundCurrency(
    items.reduce((sum, i) => sum + (Number(i.price) || 0), 0)
  );
  const feesSubtotal = roundCurrency(
    fees.reduce((sum, f) => sum + (Number(f.price) || 0), 0)
  );
  const taxableBase = Math.max(0, roundCurrency(itemsSubtotal - discountAmount));
  const derivedTaxPercent =
    explicitTaxPercent > 0
      ? explicitTaxPercent
      : taxAmount > 0 && taxableBase > 0
      ? roundCurrency((taxAmount / taxableBase) * 100)
      : 0;

  taxBreakdown.totalTax = taxAmount;
  taxBreakdown.taxPercent = derivedTaxPercent;

  const calculatedTotal = roundCurrency(
    Math.max(0, itemsSubtotal + feesSubtotal - discountAmount + taxAmount)
  );

  let delta = 0;
  let status = "unknown";
  if (detectedTotal > 0) {
    delta = roundCurrency(calculatedTotal - detectedTotal);
    status = Math.abs(delta) <= 1 ? "matched" : "mismatch";
  }

  return {
    items,
    fees,
    taxAmount,
    taxPercent: derivedTaxPercent,
    taxBreakdown,
    discountAmount,
    detectedTotal,
    reconciliation: {
      detectedTotal,
      calculatedTotal,
      itemsSubtotal,
      feesSubtotal,
      delta,
      status,
    },
  };
}

/**
 * Backward-compatible helper returning only the extracted line items array.
 */
export function parseReceiptText(rawText, defaultFriends = []) {
  return parseReceiptDetails(rawText, defaultFriends).items;
}
