/**
 * QuickSplit Mathematical Engine & Features Automated Verification Suite
 * Run with: `npm test` or `node scripts/verify-math.js`
 */

import { calculateSplit, calculateItemizedSplit, calculateCustomSplit, roundCurrency } from "../src/utils/math.js";
import { buildPartyWithBalances, calculateSettlements } from "../src/utils/settlement.js";
import { parseReceiptText, parseReceiptDetails } from "../src/utils/parser.js";
import {
  encodeSessionState,
  decodeSessionState,
  encodeSessionStateAsync,
  decodeSessionStateAsync,
  encodeTabState,
  decodeTabState,
  encodeTabStateAsync,
  decodeTabStateAsync
} from "../src/utils/shareLink.js";
import { createRandomFriends, RANDOM_NAME_POOL } from "../src/constants/index.js";
import {
  aggregateTabBalances,
  createDemoTripTab,
  mergeBillIntoTab
} from "../src/utils/tabs.js";
import { buildUpiPaymentUri, buildPaymentNudgeText } from "../src/utils/upi.js";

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

// Test 6: Smart Receipt Parser (Backward Compatibility + Rich Details)
console.log("\n[Test Suite 6] Smart Receipt Text & Details Parser:");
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

  const detailedReceipt = `
    2x Woodfired Pizza @ 225 = 450
    2x Craft IPA @ 150
    Delivery Fee 45
    Packaging Charges 15
    Promo Discount -50
    CGST 2.5% 18.75
    SGST 2.5% 18.75
    Grand Total 797.50
  `;
  const details = parseReceiptDetails(detailedReceipt, [{ id: "p1" }, { id: "p2" }]);
  assert(details.items.length === 2, "parseReceiptDetails detects 2 food/drink items");
  assert(details.items[0].price === "450", "Explicit '@ 225 = 450' does not double-multiply line total");
  assert(details.items[1].price === "300", "Explicit '2x Craft IPA @ 150' computes 300 unit-price total");
  assert(details.fees.length === 2 && details.fees[0].price === "45", "Detects delivery and packaging fees separately");
  assert(details.discountAmount === 50, "Detects negative promo discount as positive discountAmount");
  assert(details.taxAmount === 37.5 && details.taxPercent === 5, "Sums CGST+SGST amounts (37.5) and rates (5%)");
  assert(details.detectedTotal === 797.5, "Extracts printed Grand Total (797.50)");
}

// Test 7: Exact Cent Largest-Remainder Reconciliation
console.log("\n[Test Suite 7] Exact Cent Largest-Remainder Reconciliation:");
{
  const friends3 = [
    { id: "p1", name: "Friend 1" },
    { id: "p2", name: "Friend 2" },
    { id: "p3", name: "Friend 3" }
  ];

  // ₹100 / 3 itemized exact cent reconciliation
  const itemized100 = calculateItemizedSplit(
    [{ id: "i1", name: "Shared Meal", price: "100", sharedBy: ["p1", "p2", "p3"] }],
    0,
    friends3,
    false
  );
  const sum100 = roundCurrency(itemized100.breakdown.reduce((s, f) => s + f.totalShare, 0));
  assert(sum100 === 100 && itemized100.rawTotal === 100, "₹100 / 3 itemized split reconciles to exact 100.00");
  assert(
    itemized100.breakdown[0].totalShare === 33.34 && itemized100.breakdown[1].totalShare === 33.33,
    "Hamilton remainder allocates extra ₹0.01 to first share"
  );

  // ₹1000 / 3 with tax & discount exact cent reconciliation
  const itemized1000 = calculateItemizedSplit(
    [{ id: "i1", name: "Banquet", price: "1000", sharedBy: ["p1", "p2", "p3"] }],
    12,
    friends3,
    false,
    5,
    10,
    "percent"
  );
  const sum1000 = roundCurrency(itemized1000.breakdown.reduce((s, f) => s + f.totalShare, 0));
  assert(
    sum1000 === itemized1000.rawTotal,
    `₹1000 / 3 with 10% discount, 5% tax & 12% tip reconciles strictly (${sum1000} === ${itemized1000.rawTotal})`
  );

  // Zero-share participant stays strictly 0
  const zeroShareCheck = calculateItemizedSplit(
    [{ id: "i1", name: "Coffee", price: "100", sharedBy: ["p1", "p2"] }],
    0,
    friends3,
    false
  );
  const zeroFriend = zeroShareCheck.breakdown.find((f) => f.id === "p3");
  assert(zeroFriend.totalShare === 0, "Non-consuming friend receives strictly 0 during reconciliation");

  // Equal split ₹100 / 3 shares
  const equalIndivisible = calculateSplit(100, 0, 3, false);
  const equalSharesSum = roundCurrency(equalIndivisible.shares.reduce((s, x) => s + x, 0));
  assert(equalSharesSum === equalIndivisible.rawTotal, "Equal split 100/3 shares sum strictly equals rawTotal (100.00)");

  // Stale deleted friend ID fallback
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
  assert(
    multiTransfers.length === 1 &&
      multiTransfers[0].from === "Friend 1" &&
      multiTransfers[0].to === "Friend 2" &&
      multiTransfers[0].amount === 50,
    "Multiple payer mode settles exact partial payment delta"
  );
}

// Test 9: Share-Link V2 Encoding, Deflate Compression & Legacy V1 Backward Compatibility
console.log("\n[Test Suite 9] Backward-Compatible & Compressed Share Link Serialization:");
{
  const state = {
    title: "🍕 Team Lunch ₹",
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
      { id: "p1", name: "Friend 1", color: "#e05332", paid: true, paidAmount: 40 },
      { id: "p2", name: "Friend 2", color: "#0d9488", paid: false, paidAmount: 20 }
    ],
    items: [{ id: "i1", name: "Pasta & Drinks 🥂", price: "60", sharedBy: ["p1", "p2"] }]
  };

  const encoded = encodeSessionState(state);
  assert(!encoded.includes("+") && !encoded.includes("/") && !encoded.includes("="), "V2 encoding uses URL-safe Base64");
  const decoded = decodeSessionState(encoded);
  assert(decoded !== null && decoded.version === 2 && decoded.payerMode === "multiple", "Share link preserves v2 & payerMode");
  assert(decoded.singlePayerId === "p2", "Share link preserves singlePayerId");
  assert(decoded.title === "🍕 Team Lunch ₹", "UTF-8 TextEncoder/TextDecoder round-trips Unicode emojis cleanly");
  assert(decoded.tipPercent === 12.5, "Share link preserves decimal custom tipPercent");
  assert(decoded.friends[0].paidAmount === 40 && decoded.friends[1].paidAmount === 20, "Share link preserves paidAmount per friend");

  const compressedCode = await encodeSessionStateAsync(state);
  const decompressed = await decodeSessionStateAsync(compressedCode);
  assert(decompressed !== null && decompressed.title === "🍕 Team Lunch ₹" && decompressed.payerMode === "multiple", "Async deflate-raw share link round-trips cleanly");

  // Legacy unversioned v1 #share= payload (using btoa(encodeURIComponent(...)) without v, pm, sp, color)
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
  const legacyDecoded = await decodeSessionStateAsync(legacyHash);
  assert(legacyDecoded !== null && legacyDecoded.title === "Old Trip", "Decodes older unversioned v1 share link cleanly");
  assert(legacyDecoded.tipPercent === 0, "Preserves explicit 0% tip on older v1 share link");
  assert(legacyDecoded.billInput === "0", "Preserves numeric 0 billInput on older v1 share link");
  assert(legacyDecoded.payerMode === "single" && legacyDecoded.singlePayerId === "f1", "Defaults payer state cleanly on older v1 share link");
  assert(legacyDecoded.friends[0].color !== "#6366f1", "Applies Industrial Craft fallback color when omitted");
}

// Test 10: Randomized Neutral Default Roster
console.log("\n[Test Suite 10] Randomized Neutral Member Names:");
{
  const forbidden = ["rakesh", "aryan", "priya", "kumar"];
  const hasForbiddenInPool = RANDOM_NAME_POOL.some((n) => forbidden.includes(n.toLowerCase()));
  assert(!hasForbiddenInPool, "RANDOM_NAME_POOL excludes personal/local names");

  const roster = createRandomFriends(4);
  const uniqueNames = new Set(roster.map((f) => f.name));
  assert(roster.length === 4 && uniqueNames.size === 4, "createRandomFriends(4) generates 4 unique random names");
  assert(roster[0].id === "p1" && roster[0].paid === true, "Preserves initial p1 id and paid state");
}

// Test 11: Multi-Bill Trip & Flatmate Tabs Ledger Engine
console.log("\n[Test Suite 11] Multi-Bill Trip & Flatmate Tabs Ledger:");
{
  const demoTab = createDemoTripTab();
  const initialSummary = aggregateTabBalances(demoTab);

  assert(initialSummary.billCount === 4, "Demo trip contains 4 mixed equal & itemized bills");
  assert(initialSummary.totalSpent === 8800, "Demo trip total spent equals 8800");
  const netSum = roundCurrency(initialSummary.memberStats.reduce((sum, m) => sum + m.netBalance, 0));
  assert(netSum === 0, "Sum of member net balances across multi-bill tab equals exact 0.00");
  assert(!initialSummary.isFullySettled && initialSummary.settlements.length > 0, "Unsettled tab reports minimal transfers");

  // Case-insensitive name fallback when merging a bill from History with different IDs
  const historyImportedBill = {
    id: "hist_b5",
    title: "Ice Cream",
    category: "Dining",
    currency: "INR",
    mode: "equal",
    total: 400,
    payerMode: "single",
    singlePayerId: "hist_p2",
    breakdown: [
      { memberId: "hist_p1", name: "alex", share: 100, paid: 0 },
      { memberId: "hist_p2", name: "MAYA", share: 100, paid: 400 },
      { memberId: "hist_p3", name: "Jordan", share: 100, paid: 0 },
      { memberId: "hist_p4", name: "Sam", share: 100, paid: 0 }
    ]
  };
  const mergedTab = mergeBillIntoTab(demoTab, historyImportedBill);
  assert(mergedTab.members.length === 4, "Case-insensitive name matching merges into existing 4 tab members without duplicates");
  const mergedSummary = aggregateTabBalances(mergedTab);
  assert(mergedSummary.totalSpent === 9200, "Merged bill updates totalSpent cleanly to 9200");

  // Partial payment reduces remaining transfer amount cleanly
  const firstTransfer = mergedSummary.settlements[0];
  const partialTab = {
    ...mergedTab,
    recordedPayments: [
      {
        id: "pay_1",
        fromId: firstTransfer.fromId,
        toId: firstTransfer.toId,
        amount: roundCurrency(firstTransfer.amount / 2),
        createdAt: new Date().toISOString()
      }
    ]
  };
  const partialSummary = aggregateTabBalances(partialTab);
  assert(!partialSummary.isFullySettled, "Partial recorded payment keeps tab unsettled until remaining debt cleared");

  // Full recorded payments settle every transfer to 0
  const allPayments = mergedSummary.settlements.map((s, idx) => ({
    id: `pay_full_${idx}`,
    fromId: s.fromId,
    toId: s.toId,
    amount: s.amount,
    createdAt: new Date().toISOString()
  }));
  const settledTab = { ...mergedTab, recordedPayments: allPayments };
  const settledSummary = aggregateTabBalances(settledTab);
  assert(settledSummary.isFullySettled === true && settledSummary.settlements.length === 0, "Recording all transfers achieves isFullySettled === true");

  // Share link #tab= round-trip (sync + async deflate-raw)
  const syncTabEncoded = encodeTabState(settledTab);
  const syncTabDecoded = decodeTabState(syncTabEncoded);
  assert(
    syncTabDecoded !== null &&
      syncTabDecoded.name === "Goa Weekend" &&
      syncTabDecoded.bills.length === 5 &&
      syncTabDecoded.recordedPayments.length === allPayments.length,
    "Sync encodeTabState/decodeTabState preserves tab bills and recordedPayments"
  );

  const asyncTabEncoded = await encodeTabStateAsync(settledTab);
  const asyncTabDecoded = await decodeTabStateAsync(asyncTabEncoded);
  assert(
    asyncTabDecoded !== null && asyncTabDecoded.id === settledTab.id && asyncTabDecoded.bills.length === 5,
    "Async deflate-raw encodeTabStateAsync/decodeTabStateAsync round-trips tab cleanly"
  );
}

// Test 12: OCR-Noisy Thermal Receipt Parsing & Total Reconciliation
console.log("\n[Test Suite 12] OCR-Noisy Receipt Parser & Reconciliation:");
{
  const ocrFriends = [{ id: "p1" }, { id: "p2" }];

  // 1. Noisy Indian thermal receipt with multi-column Qty Item Rate Amount & split CGST/SGST
  const noisyThermal = `
    SPICE GARDEN RESTAURANT
    Bill No: 4821   Ph: 9876543210
    2  Butter Naan  60.00  120.00
    Paneer Tikka | 1 | 320 . 00 | Rs. 320.00
    Masala Chai  3  40.00  120.00
    Sub Total  560.00
    CGST 2.5 %  14.00
    SGST 2.5 %  14.00
    Grand Total  Rs. 588.00
    Thank you visit again!
  `;
  const thermalParsed = parseReceiptDetails(noisyThermal, ocrFriends);
  assert(thermalParsed.items.length === 3, "Thermal OCR extracts 3 dish lines and skips Bill No / Ph headers");
  assert(
    thermalParsed.items[0].name === "Butter Naan (x2)" && thermalParsed.items[0].price === "120",
    "Multi-column Qty Item Rate Amount keeps rightmost line total 120 without double-multiplying"
  );
  assert(
    thermalParsed.items[1].name === "Paneer Tikka" && thermalParsed.items[1].price === "320",
    "Spaced decimals & pipe separators ('320 . 00 | Rs. 320.00') normalize cleanly"
  );
  assert(
    thermalParsed.items[2].name === "Masala Chai (x3)" && thermalParsed.items[2].price === "120",
    "Item-first multi-column ('Masala Chai 3 40.00 120.00') extracts qty x3 and line total 120"
  );
  assert(
    thermalParsed.taxBreakdown.cgst === 14 &&
      thermalParsed.taxBreakdown.sgst === 14 &&
      thermalParsed.taxAmount === 28 &&
      thermalParsed.taxPercent === 5,
    "Thermal split CGST (14) + SGST (14) totals 28 and 5%"
  );
  assert(
    thermalParsed.reconciliation.status === "matched" &&
      thermalParsed.reconciliation.calculatedTotal === 588 &&
      thermalParsed.reconciliation.delta === 0,
    "Thermal Grand Total matches calculatedTotal (588) with delta === 0"
  );

  // 2. Swiggy / Zomato delivery receipt with fees, coupon discount, and GST
  const deliveryReceipt = `
    Item Total  INR 600.00
    Packaging Charges  30.00
    Platform Fee  10.00
    Restaurant Charges  20.00
    Coupon Discount  -100.00
    GST 5%  25.00
    Net Payable  INR 585.00
  `;
  const deliveryParsed = parseReceiptDetails(deliveryReceipt + "\n1x Veg Biryani 350\n1x Dal Makhani 250", ocrFriends);
  assert(deliveryParsed.fees.length === 3, "Detects Packaging Charges, Platform Fee, and Restaurant Charges");
  assert(deliveryParsed.discountAmount === 100, "Detects -100.00 coupon discount");
  assert(deliveryParsed.detectedTotal === 585, "Detects Net Payable 585.00");
  assert(
    deliveryParsed.reconciliation.status === "matched" &&
      deliveryParsed.reconciliation.calculatedTotal === 585,
    "Delivery receipt reconciles items + fees - discount + GST === 585"
  );

  // 3. Intentionally mismatched receipt (missing an item)
  const mismatchedReceipt = `
    1x Cold Coffee 180.00
    GST 5% 9.00
    Grand Total 378.00
  `;
  const mismatchParsed = parseReceiptDetails(mismatchedReceipt, ocrFriends);
  assert(
    mismatchParsed.reconciliation.status === "mismatch" &&
      mismatchParsed.reconciliation.calculatedTotal === 189 &&
      mismatchParsed.reconciliation.delta === -189,
    "Detects mismatch status and exact negative delta (-189) when an item is missing"
  );
}

// Test 13: Per-Member UPI URI Builder & WhatsApp Nudge Formatter
console.log("\n[Test Suite 13] Per-Member UPI URI & Payment Nudge:");
{
  const uri = buildUpiPaymentUri({
    upiId: "alice.doe@okaxis",
    payeeName: "Alice & Co.",
    amount: 450.5,
    note: "Goa Trip #1",
    currency: "INR"
  });
  assert(
    uri === "upi://pay?pa=alice.doe%40okaxis&pn=Alice%20%26%20Co.&am=450.50&cu=INR&tn=Goa%20Trip%20%231",
    "buildUpiPaymentUri formats 2 decimals and encodes special characters in payeeName & note"
  );

  const wholeAmountUri = buildUpiPaymentUri({
    upiId: "bob@upi",
    payeeName: "Bob",
    amount: 1200,
    note: "Dinner"
  });
  assert(wholeAmountUri.includes("am=1200.00"), "Whole integer amount is formatted strictly to 2 decimal places");

  assert(buildUpiPaymentUri({ upiId: "", payeeName: "Bob", amount: 100 }) === "", "Rejects empty VPA");
  assert(buildUpiPaymentUri({ upiId: "invalid-vpa", payeeName: "Bob", amount: 100 }) === "", "Rejects VPA missing @");
  assert(buildUpiPaymentUri({ upiId: "bob@upi", payeeName: "Bob", amount: 0 }) === "", "Rejects zero/negative amount");
  assert(
    buildUpiPaymentUri({ upiId: "bob@upi", payeeName: "Bob", amount: 50, currency: "USD" }) === "",
    "Returns empty URI for non-INR currency"
  );

  const nudgeWithUpi = buildPaymentNudgeText({
    fromName: "Friend 2",
    toName: "Friend 1",
    amountFormatted: "₹350.00",
    upiId: "friend1@okicici",
    sessionTitle: "Friday Dinner"
  });
  assert(
    nudgeWithUpi.includes("Friend 2") &&
      nudgeWithUpi.includes("₹350.00") &&
      nudgeWithUpi.includes("Friend 1") &&
      nudgeWithUpi.includes("friend1@okicici") &&
      nudgeWithUpi.includes("Friday Dinner"),
    "buildPaymentNudgeText includes debtor, amount, creditor, UPI ID & session title"
  );

  const nudgeNoUpi = buildPaymentNudgeText({
    fromName: "Guest",
    toName: "Host",
    amountFormatted: "$24.50",
    upiId: "",
    sessionTitle: "Brunch"
  });
  assert(
    !nudgeNoUpi.includes("UPI") && nudgeNoUpi.includes("$24.50"),
    "buildPaymentNudgeText omits UPI phrase gracefully when VPA is blank"
  );
}

// Test 14: Flexible Split Modes (Shares, Percent, Exact)
console.log("\n[Test Suite 14] Flexible Split Modes (Shares, Percent, Exact):");
{
  const f3 = [
    { id: "p1", name: "Member 1", color: "#e05332", paid: true, paidAmount: 0 },
    { id: "p2", name: "Member 2", color: "#0d9488", paid: false, paidAmount: 0 },
    { id: "p3", name: "Member 3", color: "#d97706", paid: false, paidAmount: 0 }
  ];

  // Shares 1x, 2x, 1x on ₹400
  const sharesWeighted = calculateCustomSplit({
    bill: 400,
    tipPercent: 0,
    friends: f3,
    mode: "shares",
    customValues: { p1: 1, p2: 2, p3: 1 },
    roundUp: false
  });
  assert(
    sharesWeighted.breakdown[0].totalShare === 100 &&
      sharesWeighted.breakdown[1].totalShare === 200 &&
      sharesWeighted.breakdown[2].totalShare === 100 &&
      sharesWeighted.totalWeight === 4,
    "Shares mode (1x, 2x, 1x on ₹400) allocates ₹100 / ₹200 / ₹100 cleanly"
  );

  // Shares 1x, 1x, 1x on ₹100 -> exact cent reconciliation
  const shares100 = calculateCustomSplit({
    bill: 100,
    tipPercent: 0,
    friends: f3,
    mode: "shares",
    customValues: { p1: 1, p2: 1, p3: 1 },
    roundUp: false
  });
  const shares100Sum = roundCurrency(shares100.breakdown.reduce((s, x) => s + x.totalShare, 0));
  assert(
    shares100Sum === 100 && shares100.breakdown[0].totalShare === 33.34,
    "Shares mode (1x, 1x, 1x on ₹100) reconciles to exact 100.00"
  );

  // Percent 50%, 30%, 20% with 5% tax & 10% tip on ₹1000
  const pctSplit = calculateCustomSplit({
    bill: 1000,
    tipPercent: 10,
    taxPercent: 5,
    friends: f3,
    mode: "percent",
    customValues: { p1: 50, p2: 30, p3: 20 },
    roundUp: false
  });
  assert(
    pctSplit.isValid === true &&
      pctSplit.percentSum === 100 &&
      pctSplit.total === 1150 &&
      pctSplit.breakdown[0].totalShare === 575 &&
      pctSplit.breakdown[1].totalShare === 345 &&
      pctSplit.breakdown[2].totalShare === 230,
    "Percent mode (50/30/20 on ₹1000 + 5% tax + 10% tip) allocates ₹575 / ₹345 / ₹230 exactly"
  );

  // Percent invalid when sum !== 100
  const badPct = calculateCustomSplit({
    bill: 500,
    friends: f3,
    mode: "percent",
    customValues: { p1: 50, p2: 20, p3: 20 }
  });
  assert(badPct.isValid === false && badPct.percentSum === 90, "Percent mode flags sum=90% as invalid");

  // Exact mode: ₹450 + ₹300 assigned out of ₹1000 discounted subtotal -> remainingAmount === 250
  const exactUnbalanced = calculateCustomSplit({
    bill: 1000,
    friends: f3,
    mode: "exact",
    customValues: { p1: 450, p2: 300, p3: 0 }
  });
  assert(
    exactUnbalanced.assignedSum === 750 &&
      exactUnbalanced.remainingAmount === 250 &&
      exactUnbalanced.isBalanced === false,
    "Exact mode computes exact remainingAmount (₹250) and isBalanced === false"
  );

  // Exact mode balanced with tax & tip
  const exactBalanced = calculateCustomSplit({
    bill: 1000,
    tipPercent: 10,
    taxPercent: 5,
    friends: f3,
    mode: "exact",
    customValues: { p1: 450, p2: 300, p3: 250 }
  });
  const exactSum = roundCurrency(exactBalanced.breakdown.reduce((s, b) => s + b.totalShare, 0));
  assert(
    exactBalanced.isBalanced === true && exactBalanced.remainingAmount === 0 && exactSum === 1150,
    "Exact mode balanced overrides reconcile exact cent total (₹1150)"
  );

  // Share-link v2 round-trip for custom split mode, customValues, tipBasis, and taxExempt
  const customEncoded = encodeSessionState({
    title: "Shares Test",
    currency: "INR",
    splitMode: "shares",
    billInput: "400",
    tipPercent: 15,
    tipBasis: "pre-discount",
    customSplitValues: { p1: 1, p2: 2, p3: 1 },
    friends: f3,
    items: [{ id: "i1", name: "Bottled Water", price: "50", sharedBy: ["p1"], taxExempt: true }]
  });
  const customDecoded = decodeSessionState(customEncoded);
  assert(
    customDecoded.splitMode === "shares" &&
      customDecoded.tipBasis === "pre-discount" &&
      customDecoded.customSplitValues?.p2 === 2 &&
      customDecoded.items[0].taxExempt === true,
    "Share link preserves custom splitMode, customValues, tipBasis, and item taxExempt flag"
  );
}

// Test 15: Real-World Tax & Tip Fairness Rules
console.log("\n[Test Suite 15] Tax & Tip Fairness (Pre-Discount Tip & Tax-Exempt Items):");
{
  const f2 = [
    { id: "p1", name: "Member 1" },
    { id: "p2", name: "Member 2" }
  ];

  // Equal split: ₹1000 bill, 20% discount (₹200 -> ₹800), 10% tip
  const postDisc = calculateSplit(1000, 10, 2, false, 0, 20, "percent", {
    tipBasis: "post-discount"
  });
  const preDisc = calculateSplit(1000, 10, 2, false, 0, 20, "percent", {
    tipBasis: "pre-discount"
  });
  assert(postDisc.tipAmount === 80 && postDisc.total === 880, "post-discount tip on ₹1000 - 20% is ₹80 (total ₹880)");
  assert(preDisc.tipAmount === 100 && preDisc.total === 900, "pre-discount tip on ₹1000 - 20% is ₹100 (total ₹900)");

  // Itemized split: Member 1 has ₹100 tax-exempt item, Member 2 has ₹100 taxable item, 10% tax, 0% tip/discount
  const exemptSplit = calculateItemizedSplit(
    [
      { id: "e1", name: "Grocery Milk", price: "100", sharedBy: ["p1"], taxExempt: true },
      { id: "e2", name: "Hot Meal", price: "100", sharedBy: ["p2"], taxExempt: false }
    ],
    0,
    f2,
    false,
    10,
    0,
    "percent",
    { tipBasis: "post-discount" }
  );
  assert(
    exemptSplit.taxableBase === 100 &&
      exemptSplit.taxExemptSubtotal === 100 &&
      exemptSplit.taxAmount === 10,
    "Itemized taxExempt applies 10% tax strictly to ₹100 taxable base (₹10 tax total)"
  );
  assert(
    exemptSplit.breakdown[0].taxShare === 0 &&
      exemptSplit.breakdown[0].totalShare === 100 &&
      exemptSplit.breakdown[1].taxShare === 10 &&
      exemptSplit.breakdown[1].totalShare === 110,
    "Member 1 with only tax-exempt item pays ₹0 tax (₹100); Member 2 pays ₹10 tax (₹110)"
  );

  // Itemized pre-discount tip + discount + taxExempt cent reconciliation
  const mixedFairness = calculateItemizedSplit(
    [
      { id: "m1", name: "Zero-Tax Voucher Item", price: "100", sharedBy: ["p1"], taxExempt: true },
      { id: "m2", name: "Taxable Dish", price: "200", sharedBy: ["p2"], taxExempt: false }
    ],
    10,
    f2,
    false,
    10,
    10,
    "percent",
    { tipBasis: "pre-discount" }
  );
  const mixedSum = roundCurrency(mixedFairness.breakdown.reduce((s, b) => s + b.totalShare, 0));
  assert(
    mixedFairness.tipAmount === 30 &&
      mixedFairness.taxAmount === 18 &&
      mixedFairness.breakdown[0].taxShare === 0 &&
      mixedSum === mixedFairness.rawTotal,
    `Mixed pre-discount tip (₹30) + tax-exempt tax (₹18) reconciles to exact cent (${mixedSum} === ${mixedFairness.rawTotal})`
  );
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
