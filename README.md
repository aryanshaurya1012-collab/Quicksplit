# QuickSplit Pro 🧾⚡

A bespoke, high-precision financial expense suite and tactical bill calculator engineered for groups, team lunches, dining parties, road trips, and shared household tabs. Built with **React 19**, **Tailwind CSS v4**, and **Vite** — designed with an unmistakable **Industrial Craft & Neo-Brutalist** aesthetic (**Space Grotesk**, **Manrope**, and **Space Mono**), physical perforated thermal register tickets, client-side deep-link session sharing, multi-payer debt minimization, and 100% offline privacy.

---

## 🎯 Architectural Arrangement & Workspace Design

Unlike generic AI-generated landing pages or standard card templates with soft purple gradients, **QuickSplit Pro** is designed like an authentic, high-utility financial operations terminal organized into a **3-Zone Tactical Workspace** across 5 dedicated views:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ QUICKSPLIT PRO  [Dinner with Team] [01 Calc][02 Settle][03 Audit][04 Log][05 Tabs]│
├─────────────────────────────────────────────────────────────────────────────┤
│ LIVE TICKER: [SUB: ₹2,400] | [TAX+TIP: +₹360] | [TOTAL: ₹2,760] | [CREW: 4] │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1. 🧮 3-Zone Tactical Split Console (Calculator View)
- **Zone 1: Financial Terminal (Inputs & Rates)**:
  - Big numeric register with mechanical denomination keys (`+50`, `+100`, `+500`, `+1000`).
  - Tactile 5-way operational mode toggle: `= Equal`, `÷ Items`, `⚖ Shares` (weights `0.5x`–`3x`), `% Percent` (live 100% gauge + Auto-Balance Remainder), and `# Exact` (fixed overrides + Split Remainder Equally).
  - Expandable Discounts & Tax/GST accordion with flat/percentage vouchers and a **`Tip on: After Discount | Original Bill`** fairness toggle (`tipBasis`).
  - Per-item **`NO TAX` / `TAX`** exempt toggle in itemized mode so grocery/tax-exempt items never incur tax.
  - Stepped Gratuity Rate gauge with micro-notes (0% to 25% presets + custom tip).
- **Zone 2: Crew & Distribution Ledger**:
  - Interactive group roster with inline member renaming, paid/due toggles, and avatar color stamps.
  - Granular dish-by-dish order entry with multi-select consumer chips in itemized mode.
  - **Smart Round-Up**: Rounds individual shares up to the nearest whole integer ($17.40 → $18.00); spare cents are automatically awarded to the server's tip bonus.
- **Zone 3: Perforated Thermal Register Check (Anchor Slip)**:
  - Physical thermal check slip with authentic dot-matrix register markings (`REG #04`, `TIME`, `TABLE 07`), subtle desktop 3D hover tilt with paper-sheen highlight (respecting `prefers-reduced-motion` and automatically flattened before PNG export), and thermal paper-feed micro-animation + sound on Save/Export.
  - **Geometric jagged tear-off bottom edge (`receipt-tear-bottom`)** and stylized barcode graphic.
  - Monospace accounting breakdown with dot leaders and member share status.
  - **Action Deck**: 1-click **Copy for WhatsApp** (with celebratory confetti), **Table-Side Share Sheet & QR**, **Download Slip (PNG Image)**, **CSV Sheet Export**, **Print / Save as PDF**, and **UPI Instant QR Code Generator**.

---

### 2. ⚖️ Debt Minimization Ledger ("Who Owes Whom")
- **Multi-Payer Contributions**: Accurately records who paid what upfront on card or cash.
- **Net Balance Audit**: Real-time auditing of Creditors (`+$45.00` to receive) vs Debtors (`-$30.00` to pay).
- **Greedy Debt Minimization Algorithm**: Calculates the absolute minimum number of peer-to-peer bank transfers needed to square everyone up.
- **Per-Transfer UPI QR & WhatsApp Nudge**: Each minimized transfer (`From ➔ To`) includes direct **QR / Pay** (pre-filled with that creditor's saved UPI ID from the local `quicksplit-upi-directory` + mobile `upi://pay` app link) and 1-tap **Nudge** copy buttons.
- **1-Click Chat Plan Copy**: Formatted plain-text summary ready to paste directly into group WhatsApp or Slack channels.

---

### 3. 📊 Financial Audit & Analytics
- **Executive KPI Cards**: Total check, average per head, peak consumer, and tax/tip ratio.
- **Segmented Contribution Proportion Bar**: Interactive visual bar displaying each participant's share percentage of the total bill.
- **Audited Ledger Table**: Complete spreadsheet breakdown showing Base Share, Discount, Tax, Tip, Total Share, and % of Check.

---

### 4. 📁 Local Archives & Saved Bills
- 100% private browser-persisted ledger stored in `localStorage`.
- Search saved splits by session title or category (`Dining`, `Travel`, `Groceries`, `Office`, `Event`).
- 1-click **Restore to Workspace** and batch CSV spreadsheet download.

---

### 5. 🔗 Table-Side Share Sheet & Deep-Link State Sharing (`#share=` & `#tab=`)
- Encodes complete single-check sessions (`#share=...`) or full Multi-Bill Trip Tabs (`#tab=...`) into compressed deflate-raw / URL-safe Base64 URLs.
- Opens a **Table-Side Share Sheet** with an offline Scan-to-Join QR code (plus automatic density warnings for extra-large multi-bill tabs), **Copy Link**, **Copy Text Summary**, and **Native Web Share** — zero database, zero server tracking, zero login required.

---

### 6. 📸 On-Device Receipt Photo Scanner (OCR) & Smart Paste
- Paste raw bill text from SMS/Swiggy/Zomato/Uber Eats **or** drop/snap/paste a thermal receipt photo right inside the browser.
- Runs `tesseract.js` lazily on-device with client-side Canvas contrast enhancement (**High-Contrast Thermal Mode**), detects multi-column quantities, delivery/packaging fees, split `CGST`/`SGST`/`GST`, and discounts, and reconciles parsed items against the printed Grand Total.

---

### 7. 📱 Installable Offline-First PWA
- Configured with `vite-plugin-pwa` (Workbox `generateSW`) to precache app bundles, SVG icons, and Google Fonts (`CacheFirst`) for identical rendering offline.
- Exposes an **Install App** trigger (`beforeinstallprompt`) and live `OFFLINE READY` / `OFFLINE MODE` status badges.

---

## 📁 Repository Structure

```
Quicksplit/
├── index.html                  # Root HTML entry point (Space Grotesk, Manrope, Space Mono)
├── package.json                # Dependencies, test runners & benchmark scripts
├── vite.config.js              # Vite and Tailwind CSS v4 configuration
├── assets/                     # Vector brand marks, icons, manifest, and dining presets
│   ├── favicon.svg             # Terracotta division badge
│   ├── icon-192.svg            # 192px PWA maskable icon
│   ├── icon-512.svg            # 512px PWA maskable icon
│   ├── site.webmanifest        # Progressive Web App manifest
│   └── sample-receipts.json    # 5 rich dining & travel presets (Pizza, Sushi, Brunch, Roadtrip, Coffee)
├── scripts/                    # Automated testing and benchmark scripts
│   ├── verify-math.js          # Mathematical, parser & share-link verification suite
│   └── benchmark.js            # High-throughput performance benchmark (>50,000 ops/sec)
├── src/                        # Modern React 19 Application
│   ├── components/             # Modular UI components
│   │   ├── Navbar.jsx                  # Industrial masthead with segmented dock and status indicators
│   │   ├── SessionHeader.jsx           # Event title editor, category dropdown & live audit chips
│   │   ├── EqualSplitForm.jsx          # Numeric terminal display & mechanical quick-add chips
│   │   ├── CustomSplitForm.jsx         # Weighted Shares, Percentage & Exact Amount Override editors
│   │   ├── ItemizedSplitForm.jsx       # Dishes/drinks order entry, tax-exempt toggle & friend tags
│   │   ├── TaxAndDiscount.jsx          # Discounts, vouchers and Sales Tax / GST selector
│   │   ├── TipSelector.jsx             # Stepped gratuity gauge & custom tip input
│   │   ├── GroupManager.jsx            # Member stepper, inline rename, paid stamps & round-up switch
│   │   ├── PayerAllocationControls.jsx # Shared single/multi-payer allocation editor
│   │   ├── ReceiptCard.jsx             # Thermal paper ticket with jagged tear edge, barcode & action deck
│   │   ├── SettlementLedgerView.jsx    # "Who Owes Whom" balance matrix & debt minimizer
│   │   ├── AnalyticsView.jsx           # Financial audit analytics, segmented bar & audit spreadsheet
│   │   ├── HistoryView.jsx             # Local archives ledger with search & 1-click restore
│   │   ├── TabsView.jsx                # Multi-bill Trip & Flatmate Tabs running ledger
│   │   ├── TabPickerPopover.jsx        # Save-to-Tab selector & inline tab creator popover
│   │   ├── SettlementModal.jsx         # Quick settlement dialog with per-transfer QR & Nudge
│   │   ├── ShareSheetModal.jsx         # Table-side offline QR, Copy Link & Native Share modal
│   │   ├── SmartPasteModal.jsx         # Dual-mode Receipt Scanner (On-Device OCR) & Smart Paste modal
│   │   ├── SampleReceiptsModal.jsx     # Preset dining scenarios loader modal
│   │   ├── HelpModal.jsx               # Keyboard shortcuts, math rules & documentation modal
│   │   ├── UpiModal.jsx                # 100% offline UPI QR generator, directory & WhatsApp nudge
│   │   ├── Footer.jsx                  # Shortcuts pill, PWA offline badge & privacy notice
│   │   └── BackToTop.jsx               # Floating scroll-to-top button
│   ├── hooks/                  # Custom React hooks
│   │   ├── useAudioHaptics.js          # Musical synthesizer chimes & click haptics
│   │   ├── usePwaInstall.js            # PWA install prompt, offline status & SW lifecycle hook
│   │   ├── useSplitKeyboardShortcuts.js# Global workspace keyboard shortcut listener
│   │   ├── useTabs.js                  # LocalStorage multi-bill trip/flatmate tabs manager
│   │   └── useTheme.js                 # High-contrast dark/light synchronization
│   ├── utils/                  # Mathematical engines & utilities
│   │   ├── index.js                    # Clean barrel export for all client utilities
│   │   ├── currency.js                 # Intl.NumberFormat currency & tip percentage formatters
│   │   ├── math.js                     # Equal and itemized math with largest-remainder cent reconciliation
│   │   ├── settlement.js               # Payer balance builder & multi-payer debt minimization algorithm
│   │   ├── tabs.js                     # Multi-bill tab aggregation, WhatsApp & CSV exporters
│   │   ├── upi.js                      # Per-member UPI directory, URI builder & nudge formatter
│   │   ├── ocrPreprocess.js            # Offscreen Canvas grayscale & contrast thermal receipt preprocessor
│   │   ├── ocr.js                      # Lazy-loaded on-device Tesseract.js worker manager
│   │   ├── parser.js                   # OCR-hardened receipt parser & Grand Total reconciliation
│   │   ├── receipt.js                  # Monospace receipt summary & settlement plan formatter
│   │   ├── csv.js                      # RFC-4180 Blob spreadsheet exporter
│   │   ├── storage.js                  # Safe localStorage persistence & history entry helpers
│   │   └── shareLink.js                # UTF-8 URL-safe Base64 / deflate-raw session & #tab= encoder/decoder
│   ├── constants/              # Application constants, currencies & presets
│   │   └── index.js                    # Currencies, presets, and Craft Studio color palette
│   ├── index.css               # Tailwind CSS v4, hard shadows & thermal tear clip-path
│   ├── main.jsx                # React DOM root mounting
│   └── App.jsx                 # Master application conductor & single source of payer state
```

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|:---:|:---|
| `1` | Switch to **Calculator** view |
| `2` | Switch to **Settlements** view |
| `3` | Switch to **Analytics** view |
| `4` | Switch to **Saved Bills** view |
| `5` | Switch to **05 Tabs** (Multi-bill Trip & Flatmate ledger) view |
| `M` | Cycle split mode (`Equal` → `Items` → `Shares` → `Percent` → `Exact`) |
| `T` | Toggle Dark / Light theme |
| `C` | Instant Copy formatted receipt summary (with confetti) |
| `S` | Save current calculation to local archive |
| `R` | Reset / zero current bill |
| `?` | Open Help & Keyboard Shortcuts guide |

---

## 🧪 Mathematical Verification & Benchmarks

Run the automated test suite and high-throughput benchmark:

```bash
# Run automated verification suite (101 tests)
npm test

# Run sub-millisecond calculation benchmark
npm run benchmark

# Build production bundle
npm run build
```

---

## 🔒 Privacy & Offline Guarantee

QuickSplit Pro executes **100% on your device**. All math computations, receipt image exports, QR codes, and session deep-links are processed entirely in client-side memory. Zero bill amounts, names, or payment details ever leave your browser.
