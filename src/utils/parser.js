import { roundCurrency } from "./math.js";

/**
 * Smart Receipt & Bill Text Parser.
 * Extracts itemized dishes, unit-price expressions (`2x Item @ 225`), fees, taxes, discounts,
 * and printed grand totals while preserving backward compatibility for `parseReceiptText`.
 */

const DIVIDER_OR_HEADER_REGEX =
  /^(?:[=-_#*]{3,}|thank\s*you.*|visit\s*again.*|tax\s*invoice.*|gstin.*|bill\s*no.*)$/i;
const SUBTOTAL_REGEX = /^(?:sub\s*total|item\s*total|food\s*total)\b/i;
const GRAND_TOTAL_REGEX = /^(?:grand\s*total|net\s*total|total\s*amount|total\s*due|amount\s*payable|balance\s*due|total)\b/i;
const TAX_LINE_REGEX = /^(?:gst|cgst|sgst|igst|utgst|vat|sales\s*tax|service\s*tax|tax)\b/i;
const FEE_LINE_REGEX =
  /^(?:delivery(?:\s+fee|\s+charges?)?|packaging(?:\s+fee|\s+charges?)?|packing\s+charges?|platform\s+fee|convenience\s+fee|service\s+charge|handling\s+fee|small\s+cart\s+fee)\b/i;
const DISCOUNT_LINE_REGEX = /^(?:discount|coupon|promo(?:\s*code)?|offer|voucher|savings|cashback)\b/i;

function parseLocaleMoney(rawNumStr) {
  if (!rawNumStr) return NaN;
  const trimmed = rawNumStr.trim();
  // Thousand-separated numbers like 1,400 or 1,400.50 -> strip commas
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(trimmed)) {
    return parseFloat(trimmed.replace(/,/g, ""));
  }
  return parseFloat(trimmed.replace(",", "."));
}

function extractTrailingMoney(line) {
  const match = line.match(
    /(\(?[-+]?\s*(?:[$₹€£]\s*)?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:[$₹€£])?\)?)$/
  );
  if (!match) return null;

  const fullToken = match[1];
  const numericValue = parseLocaleMoney(match[2]);
  if (!Number.isFinite(numericValue) || numericValue <= 0) return null;

  const isNegative = fullToken.includes("-") || (fullToken.startsWith("(") && fullToken.endsWith(")"));
  const prefixText = line.slice(0, match.index).trim().replace(/[-.:_=]+$/, "").trim();

  return {
    amount: numericValue,
    isNegative,
    prefixText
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

function parseLineAsItem(line, index, friendIds, extracted) {
  const { amount, prefixText } = extracted;

  // Case A: "2x Burger @ 150 = 300" -> prefixText ends with "@ 150"
  const explicitUnitBeforeTotal = prefixText.match(/^(.*?)\s*@\s*(?:[$₹€£]\s*)?\d+(?:[.,]\d{1,2})?$/);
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
  const { qty, name } = extractQuantityAndName(cleanPart);
  if (!name) return null;

  if (endsWithAtSign && !explicitUnitBeforeTotal && qty > 1) {
    finalPrice = roundCurrency(amount * qty);
  }

  return {
    id: `item_parsed_${Date.now()}_${index}`,
    name: qty > 1 ? `${name} (x${qty})` : name,
    price: String(roundCurrency(finalPrice)),
    sharedBy: [...friendIds]
  };
}

/**
 * Rich receipt parser returning line items plus detected fees, taxes, discounts, and printed grand total.
 */
export function parseReceiptDetails(rawText, defaultFriends = []) {
  const emptyResult = {
    items: [],
    fees: [],
    taxAmount: 0,
    taxPercent: 0,
    discountAmount: 0,
    detectedTotal: 0
  };

  if (!rawText || typeof rawText !== "string") {
    return emptyResult;
  }

  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const friendIds = Array.isArray(defaultFriends) ? defaultFriends.map((f) => f.id) : [];

  const items = [];
  const fees = [];
  let taxAmount = 0;
  let explicitTaxPercent = 0;
  let discountAmount = 0;
  let detectedTotal = 0;

  lines.forEach((line, index) => {
    if (DIVIDER_OR_HEADER_REGEX.test(line)) return;

    const extracted = extractTrailingMoney(line);
    if (!extracted) return;

    const { amount, isNegative, prefixText } = extracted;

    if (SUBTOTAL_REGEX.test(prefixText)) {
      return;
    }

    if (GRAND_TOTAL_REGEX.test(prefixText)) {
      detectedTotal = roundCurrency(amount);
      return;
    }

    if (TAX_LINE_REGEX.test(prefixText)) {
      taxAmount = roundCurrency(taxAmount + amount);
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
        name: prefixText.replace(/^[-*•>#]\s*/, "").trim(),
        price: String(roundCurrency(amount)),
        sharedBy: [...friendIds],
        isFee: true
      });
      return;
    }

    const item = parseLineAsItem(line, index, friendIds, extracted);
    if (item) {
      items.push(item);
    }
  });

  const itemsSubtotal = roundCurrency(items.reduce((sum, i) => sum + (Number(i.price) || 0), 0));
  const taxableBase = Math.max(0, roundCurrency(itemsSubtotal - discountAmount));
  const derivedTaxPercent =
    explicitTaxPercent > 0
      ? explicitTaxPercent
      : taxAmount > 0 && taxableBase > 0
      ? roundCurrency((taxAmount / taxableBase) * 100)
      : 0;

  return {
    items,
    fees,
    taxAmount,
    taxPercent: derivedTaxPercent,
    discountAmount,
    detectedTotal
  };
}

/**
 * Backward-compatible helper returning only the extracted line items array.
 */
export function parseReceiptText(rawText, defaultFriends = []) {
  return parseReceiptDetails(rawText, defaultFriends).items;
}
