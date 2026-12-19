/**
 * Financial math engines for Equal and Itemized bill splitting.
 * Enforces exact cent reconciliation via largest-remainder allocation.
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
 * Distribute integer cents across participants using Hamilton largest-remainder reconciliation
 * so the sum of returned currency amounts matches `targetTotal` to the exact cent.
 */
export function reconcileAmountsByLargestRemainder(exactAmounts, targetTotal) {
  if (!Array.isArray(exactAmounts) || exactAmounts.length === 0) {
    return [];
  }

  const targetCents = Math.max(0, Math.round((roundCurrency(targetTotal) + Number.EPSILON) * CENTS_PER_UNIT));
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
 * Mathematical engine for Equal Bill Splitting with Discounts, Taxes, and Round-Up.
 */
export function calculateSplit(
  bill,
  tipPercent,
  peopleCount,
  roundUp = false,
  taxPercent = 0,
  discountVal = 0,
  discountType = "percent"
) {
  const validBill = Number.isFinite(bill) && bill >= 0 ? roundCurrency(bill) : 0;
  const validTip = Number.isFinite(tipPercent) && tipPercent >= 0 ? tipPercent : 0;
  const validTax = Number.isFinite(taxPercent) && taxPercent >= 0 ? taxPercent : 0;
  const validPeople = Number.isInteger(peopleCount) && peopleCount >= 1 ? peopleCount : 1;

  const discountAmount = computeDiscountAmount(validBill, discountVal, discountType);
  const discountedSubtotal = Math.max(0, roundCurrency(validBill - discountAmount));

  const taxAmount = roundCurrency(discountedSubtotal * (validTax / 100));
  const rawTipAmount = roundCurrency(discountedSubtotal * (validTip / 100));
  const rawTotal = roundCurrency(discountedSubtotal + taxAmount + rawTipAmount);
  const rawPerPerson = rawTotal / validPeople;

  let perPerson = rawPerPerson;
  let roundingDifference = 0;
  let isRounded = false;

  if (roundUp && rawTotal > 0) {
    const roundedPerPerson = Math.ceil(rawPerPerson);
    if (roundedPerPerson > rawPerPerson) {
      roundingDifference = roundCurrency((roundedPerPerson * validPeople) - rawTotal);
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
    discountVal,
    discountType,
    discountAmount,
    discountedSubtotal,
    taxPercent: validTax,
    taxAmount,
    tipPercent: validTip,
    tipAmount: adjustedTip,
    rawTipAmount,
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
 * Mathematical engine for Itemized Order Splitting with Discounts, Taxes, and Largest-Remainder Reconciliation.
 */
export function calculateItemizedSplit(
  items,
  tipPercent,
  friends,
  roundUp = false,
  taxPercent = 0,
  discountVal = 0,
  discountType = "percent"
) {
  const safeFriends = Array.isArray(friends) ? friends : [];
  const safeItems = Array.isArray(items) ? items : [];
  const validTip = Number.isFinite(tipPercent) && tipPercent >= 0 ? tipPercent : 0;
  const validTax = Number.isFinite(taxPercent) && taxPercent >= 0 ? taxPercent : 0;

  const friendIds = safeFriends.map((f) => f.id);
  const friendIdSet = new Set(friendIds);
  const exactFriendSubtotals = {};
  friendIds.forEach((id) => {
    exactFriendSubtotals[id] = 0;
  });

  let exactSubtotal = 0;
  safeItems.forEach((item) => {
    const price = Number(item.price);
    if (!Number.isFinite(price) || price <= 0) return;

    exactSubtotal += price;
    const consumers = resolveItemConsumers(item, friendIdSet, friendIds);
    const perConsumer = consumers.length > 0 ? price / consumers.length : 0;

    consumers.forEach((id) => {
      exactFriendSubtotals[id] += perConsumer;
    });
  });

  const subtotal = roundCurrency(exactSubtotal);
  const discountAmount = computeDiscountAmount(subtotal, discountVal, discountType);
  const discountedSubtotal = Math.max(0, roundCurrency(subtotal - discountAmount));
  const taxAmount = roundCurrency(discountedSubtotal * (validTax / 100));
  const rawTipAmount = roundCurrency(discountedSubtotal * (validTip / 100));
  const rawTotal = roundCurrency(discountedSubtotal + taxAmount + rawTipAmount);

  const exactProportions = safeFriends.map((f) => exactFriendSubtotals[f.id] || 0);
  const reconciledDiscounted = reconcileAmountsByLargestRemainder(exactProportions, discountedSubtotal);
  const reconciledTaxes = reconcileAmountsByLargestRemainder(exactProportions, taxAmount);
  const reconciledTips = reconcileAmountsByLargestRemainder(exactProportions, rawTipAmount);
  const reconciledTotals = reconcileAmountsByLargestRemainder(exactProportions, rawTotal);

  let totalRoundingBonus = 0;
  const breakdown = safeFriends.map((f, index) => {
    const baseAmount = roundCurrency(exactFriendSubtotals[f.id] || 0);
    const discountedShare = reconciledDiscounted[index] || 0;
    const taxShare = reconciledTaxes[index] || 0;
    const rawShare = reconciledTotals[index] || 0;

    let totalShare = rawShare;
    let roundedExtra = 0;

    if (roundUp && rawShare > 0) {
      totalShare = Math.ceil(rawShare);
      roundedExtra = roundCurrency(totalShare - rawShare);
      totalRoundingBonus += roundedExtra;
    }

    const tipShare = roundCurrency((reconciledTips[index] || 0) + roundedExtra);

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
    discountVal,
    discountType,
    discountAmount,
    discountedSubtotal,
    taxPercent: validTax,
    taxAmount,
    tipPercent: validTip,
    tipAmount,
    rawTipAmount,
    total: totalCalculated,
    rawTotal,
    roundingDifference: roundCurrency(totalRoundingBonus),
    isRounded: roundUp && totalRoundingBonus > 0,
    breakdown
  };
}
