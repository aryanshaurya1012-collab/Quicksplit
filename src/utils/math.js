/**
 * Financial math engines for Equal, Itemized, Shares (Weight), Percent, and Exact bill splitting.
 * Enforces exact cent reconciliation via Hamilton largest-remainder allocation and supports
 * pre-discount vs post-discount tip basis plus per-item tax-exempt flags.
 */

const CENTS_PER_UNIT = 100;
const FLOOR_EPSILON = 1e-9;

/**
 * Round a floating point currency number to 2 decimal places safely.
 */
export function roundCurrency(val) {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * CENTS_PER_UNIT) / CENTS_PER_UNIT;
}

/**
 * Compute discount amount from a subtotal cleanly supporting percent or flat/amount vouchers.
 */
export function computeDiscountAmount(subtotal, discountVal = 0, discountType = "percent") {
  const validSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? roundCurrency(subtotal) : 0;
  const rawDiscount = Number(discountVal);
  if (!Number.isFinite(rawDiscount) || rawDiscount <= 0 || validSubtotal <= 0) {
    return 0;
  }

  if (discountType === "percent") {
    return roundCurrency(validSubtotal * (Math.min(100, rawDiscount) / 100));
  }
  return roundCurrency(Math.min(validSubtotal, rawDiscount));
}

/**
 * Resolve normalized tip basis option ("post-discount" | "pre-discount").
 */
function resolveTipBasis(optionsOrBasis) {
  const raw = typeof optionsOrBasis === "string" ? optionsOrBasis : optionsOrBasis?.tipBasis;
  return raw === "pre-discount" ? "pre-discount" : "post-discount";
}

/**
 * Distribute integer cents across participants using Hamilton largest-remainder reconciliation
 * so the sum of returned currency amounts matches `targetTotal` to the exact cent.
 */
export function reconcileAmountsByLargestRemainder(exactAmounts, targetTotal) {
  if (!Array.isArray(exactAmounts) || exactAmounts.length === 0) {
    return [];
  }

  const targetCents = Math.max(
    0,
    Math.round((roundCurrency(targetTotal) + Number.EPSILON) * CENTS_PER_UNIT)
  );
  if (targetCents === 0) {
    return exactAmounts.map(() => 0);
  }

  const exactCentsList = exactAmounts.map((val) =>
    Number.isFinite(val) && val > 0 ? val * CENTS_PER_UNIT : 0
  );
  const exactTotalCents = exactCentsList.reduce((acc, c) => acc + c, 0);

  if (exactTotalCents <= 0) {
    return exactAmounts.map(() => 0);
  }

  const scale = targetCents / exactTotalCents;
  const entries = exactCentsList.map((rawCents, index) => {
    const scaled = rawCents * scale;
    const floored = Math.floor(scaled + FLOOR_EPSILON);
    return {
      index,
      floored,
      remainder: scaled - floored
    };
  });

  const activeEntries = entries.filter((e) => exactCentsList[e.index] > 0);
  const allocations = entries.map((e) => e.floored);
  let diffCents = targetCents - allocations.reduce((acc, c) => acc + c, 0);

  if (diffCents > 0 && activeEntries.length > 0) {
    const rankedForIncrement = [...activeEntries].sort(
      (a, b) => b.remainder - a.remainder || a.index - b.index
    );
    for (let i = 0; i < diffCents; i++) {
      const target = rankedForIncrement[i % rankedForIncrement.length];
      allocations[target.index] += 1;
    }
  } else if (diffCents < 0 && activeEntries.length > 0) {
    const rankedForDecrement = [...activeEntries].sort(
      (a, b) => a.remainder - b.remainder || b.index - a.index
    );
    let remainingToRemove = Math.abs(diffCents);
    for (let i = 0; i < rankedForDecrement.length && remainingToRemove > 0; i++) {
      const idx = rankedForDecrement[i].index;
      if (allocations[idx] > 0) {
        allocations[idx] -= 1;
        remainingToRemove -= 1;
      }
    }
  }

  return allocations.map((cents) => cents / CENTS_PER_UNIT);
}

/**
 * Resolve valid consumer friend IDs for an itemized line item.
 */
function resolveItemConsumers(item, validFriendIdSet, allFriendIds) {
  if (!Array.isArray(item.sharedBy) || item.sharedBy.length === 0) {
    return allFriendIds;
  }
  const matched = item.sharedBy.filter((id) => validFriendIdSet.has(id));
  return matched.length > 0 ? matched : allFriendIds;
}

/**
 * Mathematical engine for Equal Bill Splitting with Discounts, Taxes, Tip Basis, and Round-Up.
 */
export function calculateSplit(
  bill,
  tipPercent,
  peopleCount,
  roundUp = false,
  taxPercent = 0,
  discountVal = 0,
  discountType = "percent",
  options = {}
) {
  const validBill = Number.isFinite(bill) && bill >= 0 ? roundCurrency(bill) : 0;
  const validTip = Number.isFinite(tipPercent) && tipPercent >= 0 ? tipPercent : 0;
  const validTax = Number.isFinite(taxPercent) && taxPercent >= 0 ? taxPercent : 0;
  const validPeople = Number.isInteger(peopleCount) && peopleCount >= 1 ? peopleCount : 1;
  const tipBasis = resolveTipBasis(options);

  const discountAmount = computeDiscountAmount(validBill, discountVal, discountType);
  const discountedSubtotal = Math.max(0, roundCurrency(validBill - discountAmount));

  const taxAmount = roundCurrency(discountedSubtotal * (validTax / 100));
  const tipBase = tipBasis === "pre-discount" ? validBill : discountedSubtotal;
  const rawTipAmount = roundCurrency(tipBase * (validTip / 100));
  const rawTotal = roundCurrency(discountedSubtotal + taxAmount + rawTipAmount);
  const rawPerPerson = rawTotal / validPeople;

  let perPerson = rawPerPerson;
  let roundingDifference = 0;
  let isRounded = false;

  if (roundUp && rawTotal > 0) {
    const roundedPerPerson = Math.ceil(rawPerPerson);
    if (roundedPerPerson > rawPerPerson) {
      roundingDifference = roundCurrency(roundedPerPerson * validPeople - rawTotal);
      perPerson = roundedPerPerson;
      isRounded = true;
    }
  }

  const adjustedTotal = isRounded ? roundCurrency(perPerson * validPeople) : rawTotal;
  const adjustedTip = roundCurrency(rawTipAmount + roundingDifference);

  const shares = isRounded
    ? Array.from({ length: validPeople }, () => roundCurrency(perPerson))
    : reconcileAmountsByLargestRemainder(
        Array.from({ length: validPeople }, () => rawPerPerson),
        rawTotal
      );

  const discountedShares = reconcileAmountsByLargestRemainder(
    Array.from({ length: validPeople }, () => discountedSubtotal / validPeople),
    discountedSubtotal
  );

  const tipShares = reconcileAmountsByLargestRemainder(
    Array.from({ length: validPeople }, () => adjustedTip / validPeople),
    adjustedTip
  );

  return {
    bill: validBill,
    subtotal: validBill,
    discountVal,
    discountType,
    discountAmount,
    discountedSubtotal,
    taxPercent: validTax,
    taxAmount,
    tipPercent: validTip,
    tipAmount: adjustedTip,
    rawTipAmount,
    tipBasis,
    total: adjustedTotal,
    rawTotal,
    people: validPeople,
    perPerson: roundCurrency(perPerson),
    rawPerPerson: roundCurrency(rawPerPerson),
    shares,
    discountedShares,
    tipShares,
    roundingDifference: roundCurrency(roundingDifference),
    isRounded
  };
}

/**
 * Mathematical engine for Itemized Order Splitting with Discounts, Taxes,
 * Per-Item Tax-Exempt Flags, Tip Basis, and Largest-Remainder Reconciliation.
 */
export function calculateItemizedSplit(
  items,
  tipPercent,
  friends,
  roundUp = false,
  taxPercent = 0,
  discountVal = 0,
  discountType = "percent",
  options = {}
) {
  const safeFriends = Array.isArray(friends) ? friends : [];
  const safeItems = Array.isArray(items) ? items : [];
  const validTip = Number.isFinite(tipPercent) && tipPercent >= 0 ? tipPercent : 0;
  const validTax = Number.isFinite(taxPercent) && taxPercent >= 0 ? taxPercent : 0;
  const tipBasis = resolveTipBasis(options);

  const friendIds = safeFriends.map((f) => f.id);
  const friendIdSet = new Set(friendIds);
  const exactFriendSubtotals = {};
  const exactFriendTaxableSubtotals = {};
  friendIds.forEach((id) => {
    exactFriendSubtotals[id] = 0;
    exactFriendTaxableSubtotals[id] = 0;
  });

  let exactSubtotal = 0;
  let exactTaxableSubtotal = 0;
  let exactTaxExemptSubtotal = 0;

  safeItems.forEach((item) => {
    const price = Number(item.price);
    if (!Number.isFinite(price) || price <= 0) return;

    const isTaxExempt = Boolean(item.taxExempt);
    exactSubtotal += price;
    if (isTaxExempt) {
      exactTaxExemptSubtotal += price;
    } else {
      exactTaxableSubtotal += price;
    }

    const consumers = resolveItemConsumers(item, friendIdSet, friendIds);
    const perConsumer = consumers.length > 0 ? price / consumers.length : 0;

    consumers.forEach((id) => {
      exactFriendSubtotals[id] += perConsumer;
      if (!isTaxExempt) {
        exactFriendTaxableSubtotals[id] += perConsumer;
      }
    });
  });

  const subtotal = roundCurrency(exactSubtotal);
  const discountAmount = computeDiscountAmount(subtotal, discountVal, discountType);
  const discountedSubtotal = Math.max(0, roundCurrency(subtotal - discountAmount));

  const discountRatio = exactSubtotal > 0 ? discountedSubtotal / exactSubtotal : 0;
  const taxableBase = roundCurrency(exactTaxableSubtotal * discountRatio);
  const taxAmount = roundCurrency(taxableBase * (validTax / 100));

  const tipBase = tipBasis === "pre-discount" ? subtotal : discountedSubtotal;
  const rawTipAmount = roundCurrency(tipBase * (validTip / 100));
  const rawTotal = roundCurrency(discountedSubtotal + taxAmount + rawTipAmount);

  const exactProportions = safeFriends.map((f) => exactFriendSubtotals[f.id] || 0);
  const exactTaxableProportions = safeFriends.map((f) => exactFriendTaxableSubtotals[f.id] || 0);

  const reconciledDiscounted = reconcileAmountsByLargestRemainder(exactProportions, discountedSubtotal);
  const reconciledTaxes = reconcileAmountsByLargestRemainder(exactTaxableProportions, taxAmount);
  const reconciledTips = reconcileAmountsByLargestRemainder(exactProportions, rawTipAmount);

  let totalRoundingBonus = 0;
  const breakdown = safeFriends.map((f, index) => {
    const baseAmount = roundCurrency(exactFriendSubtotals[f.id] || 0);
    const discountedShare = reconciledDiscounted[index] || 0;
    const taxShare = reconciledTaxes[index] || 0;
    const baseTipShare = reconciledTips[index] || 0;
    const rawShare = roundCurrency(discountedShare + taxShare + baseTipShare);

    let totalShare = rawShare;
    let roundedExtra = 0;

    if (roundUp && rawShare > 0) {
      totalShare = Math.ceil(rawShare);
      roundedExtra = roundCurrency(totalShare - rawShare);
      totalRoundingBonus += roundedExtra;
    }

    const tipShare = roundCurrency(baseTipShare + roundedExtra);

    return {
      id: f.id,
      name: f.name,
      color: f.color,
      paid: Boolean(f.paid),
      paidAmount: Number(f.paidAmount) || 0,
      baseAmount,
      discountedShare,
      taxShare,
      tipShare,
      rawShare,
      totalShare: roundCurrency(totalShare),
      isRounded: roundUp && roundedExtra > 0
    };
  });

  const totalCalculated = roundCurrency(breakdown.reduce((acc, f) => acc + f.totalShare, 0));
  const tipAmount = roundCurrency(rawTipAmount + totalRoundingBonus);

  return {
    subtotal,
    bill: subtotal,
    taxableBase,
    taxExemptSubtotal: roundCurrency(exactTaxExemptSubtotal),
    discountVal,
    discountType,
    discountAmount,
    discountedSubtotal,
    taxPercent: validTax,
    taxAmount,
    tipPercent: validTip,
    tipAmount,
    rawTipAmount,
    tipBasis,
    total: totalCalculated,
    rawTotal,
    roundingDifference: roundCurrency(totalRoundingBonus),
    isRounded: roundUp && totalRoundingBonus > 0,
    shares: breakdown.map((b) => b.totalShare),
    discountedShares: breakdown.map((b) => b.discountedShare),
    tipShares: breakdown.map((b) => b.tipShare),
    breakdown
  };
}

/**
 * Pure flexible split engine supporting "shares" (weights), "percent" (0-100%),
 * and "exact" (fixed overrides against the discounted subtotal).
 * Returns the exact same normalized `breakdown` shape used across all QuickSplit views.
 */
export function calculateCustomSplit({
  bill = 0,
  tipPercent = 0,
  friends = [],
  mode = "shares",
  customValues = {},
  roundUp = false,
  taxPercent = 0,
  discountVal = 0,
  discountType = "percent",
  tipBasis = "post-discount"
} = {}) {
  const safeFriends = Array.isArray(friends) ? friends : [];
  const validBill = Number.isFinite(Number(bill)) && Number(bill) >= 0 ? roundCurrency(Number(bill)) : 0;
  const validTip = Number.isFinite(Number(tipPercent)) && Number(tipPercent) >= 0 ? Number(tipPercent) : 0;
  const validTax = Number.isFinite(Number(taxPercent)) && Number(taxPercent) >= 0 ? Number(taxPercent) : 0;
  const resolvedTipBasis = resolveTipBasis(tipBasis);

  const discountAmount = computeDiscountAmount(validBill, discountVal, discountType);
  const discountedSubtotal = Math.max(0, roundCurrency(validBill - discountAmount));
  const taxAmount = roundCurrency(discountedSubtotal * (validTax / 100));
  const tipBase = resolvedTipBasis === "pre-discount" ? validBill : discountedSubtotal;
  const rawTipAmount = roundCurrency(tipBase * (validTip / 100));
  const rawTotal = roundCurrency(discountedSubtotal + taxAmount + rawTipAmount);

  const safeCustomValues = customValues && typeof customValues === "object" ? customValues : {};

  let baseShares = safeFriends.map(() => 0);
  let taxShares = safeFriends.map(() => 0);
  let tipShares = safeFriends.map(() => 0);
  let customNumbers = safeFriends.map(() => 0);

  let totalWeight = 0;
  let percentSum = 0;
  let isValid = true;
  let assignedSum = 0;
  let remainingAmount = 0;
  let isBalanced = true;

  if (mode === "shares") {
    customNumbers = safeFriends.map((f) => {
      const raw = safeCustomValues[f.id];
      if (raw === undefined || raw === null || raw === "") return 1;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    totalWeight = roundCurrency(customNumbers.reduce((acc, w) => acc + w, 0));
    const effectiveWeights = totalWeight > 0 ? customNumbers : safeFriends.map(() => 1);
    isValid = totalWeight > 0;
    isBalanced = isValid;

    baseShares = reconcileAmountsByLargestRemainder(effectiveWeights, discountedSubtotal);
    taxShares = reconcileAmountsByLargestRemainder(effectiveWeights, taxAmount);
    tipShares = reconcileAmountsByLargestRemainder(effectiveWeights, rawTipAmount);
  } else if (mode === "percent") {
    customNumbers = safeFriends.map((f) => {
      const raw = safeCustomValues[f.id];
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    percentSum = roundCurrency(customNumbers.reduce((acc, p) => acc + p, 0));
    isValid = Math.abs(percentSum - 100) <= 0.01;
    isBalanced = isValid;

    if (percentSum > 0) {
      baseShares = reconcileAmountsByLargestRemainder(customNumbers, discountedSubtotal);
      taxShares = reconcileAmountsByLargestRemainder(customNumbers, taxAmount);
      tipShares = reconcileAmountsByLargestRemainder(customNumbers, rawTipAmount);
    }
  } else if (mode === "exact") {
    customNumbers = safeFriends.map((f) => {
      const raw = safeCustomValues[f.id];
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? roundCurrency(n) : 0;
    });
    assignedSum = roundCurrency(customNumbers.reduce((acc, a) => acc + a, 0));
    remainingAmount = roundCurrency(discountedSubtotal - assignedSum);
    isBalanced = Math.abs(remainingAmount) <= 0.01;
    isValid = isBalanced;

    baseShares = customNumbers;
    if (assignedSum > 0) {
      taxShares = reconcileAmountsByLargestRemainder(customNumbers, taxAmount);
      tipShares = reconcileAmountsByLargestRemainder(customNumbers, rawTipAmount);
    }
  }

  let totalRoundingBonus = 0;
  const breakdown = safeFriends.map((f, index) => {
    const discountedShare = roundCurrency(baseShares[index] || 0);
    const taxShare = roundCurrency(taxShares[index] || 0);
    const baseTipShare = roundCurrency(tipShares[index] || 0);
    const rawShare = roundCurrency(discountedShare + taxShare + baseTipShare);

    let totalShare = rawShare;
    let roundedExtra = 0;

    if (roundUp && rawShare > 0) {
      totalShare = Math.ceil(rawShare);
      roundedExtra = roundCurrency(totalShare - rawShare);
      totalRoundingBonus += roundedExtra;
    }

    const tipShare = roundCurrency(baseTipShare + roundedExtra);
    const baseAmount =
      discountedSubtotal > 0 && validBill > 0
        ? roundCurrency(discountedShare * (validBill / discountedSubtotal))
        : discountedShare;

    return {
      id: f.id,
      name: f.name,
      color: f.color,
      paid: Boolean(f.paid),
      paidAmount: Number(f.paidAmount) || 0,
      baseAmount,
      discountedShare,
      taxShare,
      tipShare,
      rawShare,
      totalShare: roundCurrency(totalShare),
      isRounded: roundUp && roundedExtra > 0,
      customValue: customNumbers[index]
    };
  });

  const totalCalculated = roundCurrency(breakdown.reduce((acc, f) => acc + f.totalShare, 0));
  const tipAmount = roundCurrency(rawTipAmount + totalRoundingBonus);

  return {
    mode,
    bill: validBill,
    subtotal: validBill,
    discountVal,
    discountType,
    discountAmount,
    discountedSubtotal,
    taxPercent: validTax,
    taxAmount,
    tipPercent: validTip,
    tipAmount,
    rawTipAmount,
    tipBasis: resolvedTipBasis,
    total: totalCalculated,
    rawTotal,
    people: safeFriends.length,
    perPerson: safeFriends.length > 0 ? roundCurrency(totalCalculated / safeFriends.length) : 0,
    roundingDifference: roundCurrency(totalRoundingBonus),
    isRounded: roundUp && totalRoundingBonus > 0,
    shares: breakdown.map((b) => b.totalShare),
    discountedShares: breakdown.map((b) => b.discountedShare),
    tipShares: breakdown.map((b) => b.tipShare),
    breakdown,
    totalWeight,
    percentSum,
    isValid,
    assignedSum,
    remainingAmount,
    isBalanced,
    targetAmount: discountedSubtotal
  };
}
