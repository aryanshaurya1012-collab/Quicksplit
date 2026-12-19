/**
 * Smart Receipt & Bill Text Parser.
 * Automatically extracts line items, quantities, and prices from pasted receipt text.
 */

const NON_ITEM_PREFIX_REGEX =
  /^(?:sub\s*total|grand\s*total|net\s*total|total(?:\s+amount|\s+due)?|gst|cgst|sgst|igst|vat|sales\s*tax|tax(?:\s+invoice)?|service\s*charge|discount|promo|tip|gratuity|round\s*off|balance\s*due|cash|card|change|thank\s*you|visit\s*again)\b/i;

const NON_ITEM_SUBSTRING_TERMS = [
  "subtotal",
  "grand total",
  "total amount",
  "tax invoice",
  "thank you",
  "gstin",
  "visit again"
];

function isSummaryOrMetaLine(line) {
  if (/^[=-_#*]{3,}$/.test(line)) return true;
  if (NON_ITEM_PREFIX_REGEX.test(line)) return true;
  const lower = line.toLowerCase();
  return NON_ITEM_SUBSTRING_TERMS.some((term) => lower.includes(term));
}

function extractLineItem(line, index, friendIds) {
  const priceMatch = line.match(/(?:[$₹€£]\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:[$₹€£])?$/);
  if (!priceMatch) return null;

  const priceNum = parseFloat(priceMatch[1].replace(",", "."));
  if (!Number.isFinite(priceNum) || priceNum <= 0) return null;

  let textPart = line.slice(0, priceMatch.index).trim().replace(/[-.:_]+$/, "").trim();
  if (NON_ITEM_PREFIX_REGEX.test(textPart)) return null;

  const qtyMatch = textPart.match(/^(\d+)\s*(?:[xX*]|\b)\s*(.+)/);
  let name = textPart;
  let qty = 1;

  if (qtyMatch) {
    const parsedQty = parseInt(qtyMatch[1], 10);
    if (parsedQty > 0 && parsedQty <= 20) {
      qty = parsedQty;
      name = qtyMatch[2].trim();
    }
  }

  name = name.replace(/^[-*•>#]\s*/, "").trim();
  if (!name) return null;

  return {
    id: `item_parsed_${Date.now()}_${index}`,
    name: qty > 1 ? `${name} (x${qty})` : name,
    price: String(priceNum),
    sharedBy: [...friendIds]
  };
}

export function parseReceiptText(rawText, defaultFriends = []) {
  if (!rawText || typeof rawText !== "string") {
    return [];
  }

  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const friendIds = Array.isArray(defaultFriends) ? defaultFriends.map((f) => f.id) : [];

  return lines
    .filter((line) => !isSummaryOrMetaLine(line))
    .map((line, index) => extractLineItem(line, index, friendIds))
    .filter(Boolean);
}
