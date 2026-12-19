import { roundCurrency } from "./math.js";
import { formatCurrency } from "./currency.js";

/**
 * Combine split calculation outputs with the single source of truth payer state
 * (`payerMode`, `singlePayerId`, `friends[].paidAmount`) to compute each member's
 * fair share, upfront contribution, and net settlement balance.
 */
export function buildPartyWithBalances({
  friends = [],
  splitMode = "equal",
  activeSplit = {},
  itemizedSplit = {},
  payerMode = "single",
  singlePayerId
}) {
  const safeFriends = Array.isArray(friends) ? friends : [];
  const isItemized = splitMode === "itemized";
  const hasBreakdown =
    isItemized || splitMode === "shares" || splitMode === "percent" || splitMode === "exact";
  const sourceBreakdown = isItemized ? itemizedSplit.breakdown : activeSplit.breakdown;
  const totalCheck = isItemized
    ? Number(itemizedSplit.total) || 0
    : Number(activeSplit.total) || 0;

  const validSinglePayerId =
    singlePayerId && safeFriends.some((f) => f.id === singlePayerId)
      ? singlePayerId
      : safeFriends[0]?.id;

  return safeFriends.map((friend, index) => {
    let fairShare = 0;
    if (hasBreakdown && Array.isArray(sourceBreakdown)) {
      const itemFriend = sourceBreakdown.find((b) => b.id === friend.id);
      fairShare = itemFriend ? Number(itemFriend.totalShare) || 0 : 0;
    } else if (Array.isArray(activeSplit.shares) && typeof activeSplit.shares[index] === "number") {
      fairShare = activeSplit.shares[index];
    } else {
      fairShare = Number(activeSplit.perPerson) || 0;
    }

    const paidAmount =
      payerMode === "single"
        ? friend.id === validSinglePayerId
          ? totalCheck
          : 0
        : Number(friend.paidAmount) || 0;

    return {
      ...friend,
      totalShare: fairShare,
      paidAmount,
      netBalance: roundCurrency(paidAmount - fairShare)
    };
  });
}

/**
 * Computes optimal debt settlement ("Who owes whom") among friends.
 * Uses a greedy creditor-debtor matcher to minimize total direct transfers.
 *
 * @param {Array} friends - Array of { id, name, paidAmount, totalShare }
 * @param {string} currencyCode
 * @returns {Array} Array of { from: string, to: string, amount: number, formatted: string }
 */
export function calculateSettlements(friends, currencyCode = "INR") {
  if (!Array.isArray(friends) || friends.length <= 1) {
    return [];
  }

  const creditors = [];
  const debtors = [];

  friends.forEach((f) => {
    const paid = Number(f.paidAmount) || 0;
    const share = Number(f.totalShare) || 0;
    const net = roundCurrency(paid - share);

    if (net > 0.01) {
      creditors.push({ id: f.id, name: f.name, net });
    } else if (net < -0.01) {
      debtors.push({ id: f.id, name: f.name, net: Math.abs(net) });
    }
  });

  creditors.sort((a, b) => b.net - a.net);
  debtors.sort((a, b) => b.net - a.net);

  const transactions = [];
  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];
    const amount = roundCurrency(Math.min(creditor.net, debtor.net));

    if (amount > 0.01) {
      transactions.push({
        from: debtor.name,
        to: creditor.name,
        fromId: debtor.id,
        toId: creditor.id,
        amount,
        formatted: formatCurrency(amount, currencyCode)
      });
    }

    creditor.net = roundCurrency(creditor.net - amount);
    debtor.net = roundCurrency(debtor.net - amount);

    if (creditor.net <= 0.01) cIdx++;
    if (debtor.net <= 0.01) dIdx++;
  }

  return transactions;
}
