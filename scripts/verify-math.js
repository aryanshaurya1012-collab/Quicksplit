/**
 * QuickSplit Mathematical Engine & Features Automated Verification Suite
 * Run with: `npm test` or `node scripts/verify-math.js`
 */

import { calculateSplit, calculateItemizedSplit, roundCurrency } from "../src/utils/math.js";
import { buildPartyWithBalances, calculateSettlements } from "../src/utils/settlement.js";
import { parseReceiptText } from "../src/utils/parser.js";
import { encodeSessionState, decodeSessionState } from "../src/utils/shareLink.js";

let passes = 0;
let fails = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passes++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    fails++;
  }
}

console.log("\n==========================================");
console.log("  QuickSplit Math & Feature Verification  ");
console.log("==========================================\n");

// Test 1: Standard Equal Split
console.log("[Test Suite 1] Standard Equal Split Math:");
{
  const res = calculateSplit(1000, 10, 4, false);
  assert(res.bill === 1000, "Subtotal should be 1000");
  assert(res.tipAmount === 100, "Tip amount (10%) should be 100");
  assert(res.total === 1100, "Total check should be 1100");
  assert(res.perPerson === 275, "Per person share should be exactly 275");
  assert(!res.isRounded, "Should not be rounded");
}

// Test 2: Equal Split with Round-Up to Ceiling
console.log("\n[Test Suite 2] Smart Round-Up Ceiling Logic:");
{
  const res = calculateSplit(1000, 15, 3, true);
  assert(res.rawPerPerson >= 383.33 && res.rawPerPerson <= 383.34, "Raw per person should be ~383.33");
  assert(res.perPerson === 384, "Rounded per person must be 384");
  assert(res.total === 384 * 3, "Adjusted total should be 1152");
  assert(res.roundingDifference === 2, "Rounding bonus credited to tip should be exactly 2");
  assert(res.tipAmount === 150 + 2, "Adjusted tip should include the 2 rounding bonus");
  assert(res.isRounded === true, "isRounded flag must be true");
}

// Test 3: Discounts and Tax Engine
console.log("\n[Test Suite 3] Discounts and Taxes Engine:");
{
  const res = calculateSplit(1000, 10, 3, false, 5, 10, "percent");
  assert(res.discountAmount === 100, "10% discount on 1000 should be 100");
  assert(res.discountedSubtotal === 900, "Discounted subtotal should be 900");
  assert(res.taxAmount === 45, "5% tax on 900 should be 45");
  assert(res.tipAmount === 90, "10% tip on 900 should be 90");
  assert(res.total === 1035, "Total check should be 1035");
  assert(res.perPerson === 345, "Each person pays 345");
}

// Test 4: Itemized Split with Consumer Subsets
console.log("\n[Test Suite 4] Itemized Split with Consumer Subsets:");
{
  const friends = [
    { id: "p1", name: "Alice", paid: true },
    { id: "p2", name: "Bob", paid: false },
    { id: "p3", name: "Charlie", paid: false }
  ];

  const items = [
    { id: "i1", name: "Nachos", price: "300", sharedBy: ["p1", "p2", "p3"] },
    { id: "i2", name: "Pizza", price: "200", sharedBy: ["p1", "p2"] },
    { id: "i3", name: "Dessert", price: "100", sharedBy: ["p3"] }
  ];

  const res = calculateItemizedSplit(items, 10, friends, false);
  assert(res.subtotal === 600, "Subtotal is 600");
  assert(res.tipAmount === 60, "Tip amount is 60");
  assert(res.total === 660, "Total is 660");

  const alice = res.breakdown.find((f) => f.id === "p1");
  const charlie = res.breakdown.find((f) => f.id === "p3");
  assert(alice.totalShare === 220, "Alice's share with 10% tip should be 220");
  assert(charlie.totalShare === 220, "Charlie's share with 10% tip should be 220");
}

// Test 5: Multi-Payer Debt Settlement Engine
console.log("\n[Test Suite 5] Multi-Payer Debt Settlement Minimizer:");
{
  const party = [
    { id: "p1", name: "Alice", paidAmount: 1000, totalShare: 250 },
    { id: "p2", name: "Bob", paidAmount: 0, totalShare: 250 },
    { id: "p3", name: "Charlie", paidAmount: 0, totalShare: 250 },
    { id: "p4", name: "David", paidAmount: 0, totalShare: 250 }
  ];

  const transfers = calculateSettlements(party, "INR");
  assert(transfers.length === 3, "Exactly 3 transfers required");
  assert(transfers.every((t) => t.to === "Alice" && t.amount === 250), "All 3 friends pay Alice 250 directly");
}

// Test 6: Smart Receipt Text Parser & Summary Line Filtering
console.log("\n[Test Suite 6] Smart Receipt Text Parser:");
{
  const receiptSample = `
    THE BISTRO
    2x Margherita Pizza 450
    Garlic Bread $180
    2 Craft Beers 600
    Subtotal 1230
    GST 5%: 61.50
    Total: 1291.50
    Thank you visit again!
  `;

  const parsed = parseReceiptText(receiptSample, [{ id: "p1" }, { id: "p2" }]);
  assert(parsed.length === 3, "Parsed exactly 3 food/drink items while skipping Subtotal, GST & Total");
  assert(parsed[0].name.includes("Margherita Pizza"), "Item 1 is Margherita Pizza");
  assert(parsed[0].price === "450", "Item 1 price is 450");
  assert(parsed[1].name === "Garlic Bread", "Item 2 is Garlic Bread");
  assert(parsed[1].price === "180", "Item 2 price is 180");
}

// Test 7: Exact Cent Largest-Remainder Reconciliation
console.log("\n[Test Suite 7] Exact Cent Largest-Remainder Reconciliation:");
{
  const friends3 = [
    { id: "p1", name: "Friend 1" },
    { id: "p2", name: "Friend 2" },
    { id: "p3", name: "Friend 3" }
  ];

  const equalIndivisible = calculateSplit(100, 0, 3, false);
  const equalSharesSum = roundCurrency(equalIndivisible.shares.reduce((s, x) => s + x, 0));
  assert(equalSharesSum === equalIndivisible.rawTotal, "Equal split 100/3 shares sum strictly equals rawTotal (100.00)");
  assert(equalIndivisible.shares[0] === 33.34 && equalIndivisible.shares[1] === 33.33, "Hamilton remainder awards extra cent cleanly");

  const itemizedIndivisible = calculateItemizedSplit(
    [
      { id: "i1", name: "Shared Platter", price: "100", sharedBy: ["p1", "p2", "p3"] },
      { id: "i2", name: "Drink", price: "43.17", sharedBy: ["p1", "p2"] },
      { id: "i3", name: "Dessert", price: "19.99", sharedBy: ["p2", "p3"] }
    ],
    13.5,
    friends3,
    false,
    8.25,
    11,
    "flat"
  );
  const breakdownSum = roundCurrency(itemizedIndivisible.breakdown.reduce((s, f) => s + f.totalShare, 0));
  assert(breakdownSum === itemizedIndivisible.rawTotal, `Itemized sum(breakdown.totalShare) (${breakdownSum}) === rawTotal (${itemizedIndivisible.rawTotal})`);
  assert(itemizedIndivisible.total === itemizedIndivisible.rawTotal, "Itemized total equals rawTotal when roundUp is false");

  const staleConsumerSplit = calculateItemizedSplit(
    [{ id: "i1", name: "Coffee", price: "100", sharedBy: ["deleted_friend"] }],
    0,
    friends3,
    false
  );
  const staleSum = roundCurrency(staleConsumerSplit.breakdown.reduce((s, f) => s + f.totalShare, 0));
  assert(staleSum === 100, "Stale deleted friend IDs safely fall back to remaining group");
}

// Test 8: Single Source of Truth Payer Balance Builder
console.log("\n[Test Suite 8] Payer Balance Synchronization:");
{
  const friends = [
    { id: "p1", name: "Friend 1", color: "#e05332", paid: false, paidAmount: 50 },
    { id: "p2", name: "Friend 2", color: "#0d9488", paid: false, paidAmount: 150 },
    { id: "p3", name: "Friend 3", color: "#d97706", paid: false, paidAmount: 100 }
  ];
  const equalSplit = calculateSplit(300, 0, 3, false);

  const singleParty = buildPartyWithBalances({
    friends,
    splitMode: "equal",
    activeSplit: equalSplit,
    payerMode: "single",
    singlePayerId: "p2"
  });
  const singleTransfers = calculateSettlements(singleParty, "INR");
  assert(singleTransfers.length === 2, "Single payer mode routes 2 transfers to selected singlePayerId");
  assert(singleTransfers.every((t) => t.to === "Friend 2" && t.amount === 100), "Both peers owe Friend 2 exactly 100");

  const multiParty = buildPartyWithBalances({
    friends,
    splitMode: "equal",
    activeSplit: equalSplit,
    payerMode: "multiple",
    singlePayerId: "p1"
  });
  const multiTransfers = calculateSettlements(multiParty, "INR");
  assert(multiTransfers.length === 1 && multiTransfers[0].from === "Friend 1" && multiTransfers[0].to === "Friend 2" && multiTransfers[0].amount === 50, "Multiple payer mode settles exact partial payment delta");
}

// Test 9: Share-Link V2 Encoding & Backward-Compatible Legacy Decoding
console.log("\n[Test Suite 9] Backward-Compatible Share Link Serialization:");
{
  const state = {
    title: "Team Lunch",
    category: "Office",
    currency: "USD",
    splitMode: "itemized",
    billInput: "",
    tipPercent: 12.5,
    roundUp: false,
    discountVal: 10,
    discountType: "percent",
    taxPercent: 8.5,
    payerMode: "multiple",
    singlePayerId: "p2",
    friends: [
      { id: "p1", name: "A", color: "#e05332", paid: true, paidAmount: 40 },
      { id: "p2", name: "B", color: "#0d9488", paid: false, paidAmount: 20 }
    ],
    items: [{ id: "i1", name: "Pasta", price: "60", sharedBy: ["p1", "p2"] }]
  };

  const encoded = encodeSessionState(state);
  const decoded = decodeSessionState(encoded);
  assert(decoded !== null && decoded.payerMode === "multiple", "Share link preserves payerMode");
  assert(decoded.singlePayerId === "p2", "Share link preserves singlePayerId");
  assert(decoded.tipPercent === 12.5, "Share link preserves decimal custom tipPercent");
  assert(decoded.friends[0].paidAmount === 40 && decoded.friends[1].paidAmount === 20, "Share link preserves paidAmount per friend");

  // Legacy unversioned #share= payload (without v, pm, sp, color)
  const legacyPayload = {
    t: "Old Trip",
    cur: "INR",
    m: "equal",
    b: 0,
    tip: 0,
    ru: false,
    fr: [
      { id: "f1", n: "User 1", p: true, pa: 0 },
      { id: "f2", n: "User 2", p: false, pa: 0 }
    ],
    it: []
  };
  const legacyHash = btoa(encodeURIComponent(JSON.stringify(legacyPayload)));
  const legacyDecoded = decodeSessionState(legacyHash);
  assert(legacyDecoded !== null && legacyDecoded.title === "Old Trip", "Decodes older unversioned share link cleanly");
  assert(legacyDecoded.tipPercent === 0, "Preserves explicit 0% tip on older share link");
  assert(legacyDecoded.billInput === "0", "Preserves numeric 0 billInput on older share link");
  assert(legacyDecoded.payerMode === "single" && legacyDecoded.singlePayerId === "f1", "Defaults payer state cleanly on older share link");
  assert(legacyDecoded.friends[0].color !== "#6366f1", "Applies Industrial Craft fallback color when omitted");
}

console.log("\n==========================================");
if (fails === 0) {
  console.log(`  🎉 ALL ${passes} TESTS PASSED CLEANLY! `);
  console.log("==========================================\n");
  process.exit(0);
} else {
  console.error(`  ❌ ${fails} TESTS FAILED! `);
  console.log("==========================================\n");
  process.exit(1);
}
