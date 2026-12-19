/**
 * Escapes an individual CSV cell safely following RFC 4180 and preventing formula injection.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? "");
  const safeStr = /^[=+\-@\t\r]/.test(str) && typeof value === "string" ? `'${str}` : str;
  return `"${safeStr.replace(/"/g, '""')}"`;
}

/**
 * Triggers a pure client-side CSV file download from an array of rows.
 */
export function downloadCsvRows(rows, filename) {
  const csvContent = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", blobUrl);
  link.setAttribute("download", filename || `QuickSplit-Export-${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}

/**
 * Generates and downloads a CSV spreadsheet of the split purely client-side via Blob.
 */
export function exportToCSV(splitData, currencyCode = "INR", friends = [], items = []) {
  const rows = [];

  rows.push(["QuickSplit Pro - Expense & Check Summary"]);
  rows.push(["Generated on", new Date().toLocaleString()]);
  rows.push(["Currency", currencyCode]);
  rows.push([]);

  if (Array.isArray(items) && items.length > 0) {
    rows.push(["--- ITEM BREAKDOWN ---"]);
    rows.push(["Item Name", "Price", "Shared By", "Cost Per Consumer"]);
    items.forEach((item) => {
      const consumers = (item.sharedBy || [])
        .map((id) => friends.find((f) => f.id === id)?.name || id)
        .join("; ");
      const count = item.sharedBy && item.sharedBy.length > 0 ? item.sharedBy.length : 1;
      const perConsumer = (Number(item.price || 0) / count).toFixed(2);
      rows.push([item.name, item.price, consumers, perConsumer]);
    });
    rows.push([]);
  }

  rows.push(["--- TOTALS ---"]);
  rows.push(["Subtotal", splitData.bill]);
  if (splitData.discountAmount > 0) {
    rows.push(["Discount", -Math.abs(splitData.discountAmount)]);
  }
  if (splitData.taxAmount > 0) {
    rows.push(["Tax", splitData.taxAmount]);
  }
  rows.push(["Tip", splitData.tipAmount]);
  rows.push(["Total Check", splitData.total]);
  rows.push([]);

  rows.push(["--- INDIVIDUAL SHARES ---"]);
  rows.push(["Participant", "Amount Due", "Upfront Paid", "Paid Status"]);
  friends.forEach((f, idx) => {
    const fallbackShare = Array.isArray(splitData.shares) && typeof splitData.shares[idx] === "number"
      ? splitData.shares[idx]
      : splitData.perPerson;
    const amount = typeof f.totalShare === "number" ? f.totalShare : fallbackShare;
    rows.push([f.name, amount, Number(f.paidAmount) || 0, f.paid ? "Paid" : "Pending"]);
  });

  downloadCsvRows(rows, `QuickSplit-Summary-${Date.now()}.csv`);
}
