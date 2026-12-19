<div align="center">

<img src="./assets/icon-192.svg" width="64" height="64" alt="QuickSplit Pro logo" />

# QuickSplit Pro

**Zero-backend, offline-first bill splitter & multi-bill trip ledger with Industrial Craft thermal-receipt UI, on-device OCR, and UPI QR settlements.**

<p>
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vite-8-1C1917?style=flat-square&logo=vite&logoColor=FFD62E" alt="Vite 8" />
  <img src="https://img.shields.io/badge/PWA-Offline_Ready-0D9488?style=flat-square&logo=pwa&logoColor=FFFFFF" alt="Offline PWA" />
  <img src="https://img.shields.io/badge/Privacy-Zero--Backend-1C1917?style=flat-square" alt="Zero-Backend Privacy" />
  <img src="https://img.shields.io/badge/Tests-101_Passing-0D9488?style=flat-square" alt="101 Tests Passing" />
  <img src="https://img.shields.io/badge/License-MIT-E05332?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#features">Features</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#math--privacy">Math &amp; Privacy</a> &middot;
  <a href="#keyboard-shortcuts">Keyboard Shortcuts</a>
</p>

</div>

---

## Visual Showcase

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/calculator-light.png" alt="QuickSplit Pro 3-Zone Tactical Split Console and Thermal Receipt Slip in Light Mode" width="100%" />
      <p align="center"><strong>01 Calculator (Light Mode)</strong> — 3-Zone console, 5-mode segmented bar &amp; live thermal check slip</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/tabs-dark.png" alt="QuickSplit Pro 05 Tabs Multi-Bill Trip Ledger with Goa Weekend demo loaded in Dark Mode" width="100%" />
      <p align="center"><strong>05 Tabs (Dark Mode)</strong> — Multi-bill Goa Weekend ledger, running balances &amp; per-transfer UPI QR / Nudge</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="./docs/screenshots/scanner-ocr.png" alt="QuickSplit Pro dual-mode Receipt Scanner and Smart Paste modal with verified total reconciliation banner" width="72%" />
      <p align="center"><strong>On-Device Receipt Scanner &amp; Parser</strong> — Lazy-loaded Tesseract.js OCR, High-Contrast Thermal Mode &amp; Grand Total verification</p>
    </td>
  </tr>
</table>

---

## Why QuickSplit Pro?

| Capability | **QuickSplit Pro** | Splitwise | Tricount |
| :--- | :--- | :--- | :--- |
| **Account Required** | None — opens directly in browser | Required (email / login) | Optional locally; login for cloud sync |
| **Offline PWA Support** | Full Workbox precaching + installable app | Limited without connection | Partial offline cache |
| **Receipt OCR Privacy** | 100% on-device (`tesseract.js` Web Worker) | Server-side processing | Server-side / cloud upload |
| **Multi-Bill Trip Tabs** | Local-first ledger with undoable repayments | Cloud groups & balances | Cloud-synced tricounts |
| **Per-Person UPI QR** | Built-in `upi://pay` QR + local VPA directory + WhatsApp nudge | Not built-in | Not built-in |
| **Zero-Server Share Links** | Deflate-compressed `#share=` & `#tab=` hashes + Scan-to-Join QR | Invite link requires account | Invite link tied to cloud ID |

---

<a id="features"></a>
## Core Capabilities

QuickSplit Pro organizes the workflow into five keyboard-accessible views (`01 Calculator`, `02 Settlements`, `03 Analytics`, `04 Saved Bills`, `05 Tabs`):

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>5 Flexible Split Modes</h3>
      <p>Switch cleanly in <code>01 Calculator</code> (or cycle with <code>M</code>): <strong>Equal</strong>, <strong>Itemized</strong> (with per-item <code>NO TAX</code> toggle), <strong>Weight / Shares</strong> (<code>0.5x–3x</code> presets &amp; steppers), <strong>Percentage</strong> (live 100% gauge + Auto-Balance Remainder), and <strong>Exact Amount</strong> overrides (live Remaining audit + Split Remainder Equally).</p>
    </td>
    <td width="50%" valign="top">
      <h3>Real-World Fairness Math</h3>
      <p>Hamilton largest-remainder cent reconciliation eliminates penny drift (<code>₹100 ÷ 3 = ₹33.34 + ₹33.33 + ₹33.33</code>). Supports a <strong>Pre-Discount vs. Post-Discount</strong> tip basis toggle and <strong>Smart Ceiling Round-Up</strong> that credits spare cents to the tip bonus.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Multi-Bill Trip &amp; Flatmate Tabs</h3>
      <p><code>05 Tabs</code> aggregates multiple equal and itemized bills into one running net-balance ledger. Record partial or full repayments (with one-click undo), load the built-in <strong>Goa Weekend</strong> demo trip, export CSVs, and compute a single minimum transfer plan.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Zero-Server On-Device Receipt OCR</h3>
      <p>Drop, snap, or paste (<code>Ctrl+V</code>) a receipt screenshot in <strong>Scan / Paste</strong>. A lazy-loaded <code>tesseract.js</code> worker runs locally after Canvas grayscale contrast stretching, parsing multi-column thermal lines, delivery/packaging fees, split <code>CGST</code>/<code>SGST</code>/<code>GST</code>, coupons, and cross-checking against the printed Grand Total.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Frictionless Payments &amp; Table-Side Sharing</h3>
      <p>Save member VPAs in a local <code>quicksplit-upi-directory</code> for auto-filled per-transfer <strong>QR / Pay</strong> modals (with mobile <code>Open UPI App</code> links) and 1-tap <strong>WhatsApp Nudge</strong> reminders. Share checks or full tabs via compressed <code>#share=</code> / <code>#tab=</code> URLs inside the <strong>Table-Side Share Sheet</strong> with an offline Scan-to-Join QR.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Thermal Craft, Exports &amp; Offline PWA</h3>
      <p>Industrial Craft typography (<strong>Space Grotesk</strong>, <strong>Manrope</strong>, <strong>Space Mono</strong>) with dark/light parity, Web Audio tactile clicks &amp; paper-feed audio, subtle ±3.5° 3D-tilt thermal receipt preview (automatically flattened before PNG export), CSV/PDF exports, and full Workbox service worker precaching with install prompt support.</p>
    </td>
  </tr>
</table>

---

<a id="architecture"></a>
## Architecture & Project Tree

```text
Quicksplit/
├── index.html                  # Root HTML entry (fonts & dark-mode pre-paint guard)
├── package.json                # Dependencies, test runner, benchmark & Vite scripts
├── vite.config.js              # Vite 8, Tailwind CSS v4 & Workbox PWA config
├── assets/                     # Source SVG icons, manifest & preset JSON
│   ├── favicon.svg
│   ├── icon-192.svg
│   ├── icon-512.svg
│   ├── sample-receipts.json
│   └── site.webmanifest
├── public/assets/              # Static icons copied verbatim & precached by Workbox
│   ├── favicon.svg
│   ├── icon-192.svg
│   └── icon-512.svg
├── docs/screenshots/           # README visual showcase captures (1440x900)
│   ├── calculator-light.png
│   ├── scanner-ocr.png
│   └── tabs-dark.png
├── scripts/
│   ├── verify-math.js          # 15-suite verification script (101 assertions)
│   └── benchmark.js            # Performance benchmark suite
└── src/
    ├── App.jsx                 # Root state coordinator (single source of truth)
    ├── index.css               # Tailwind v4 tokens, hard shadows & thermal animations
    ├── main.jsx                # React 19 root mount
    ├── constants/
    │   └── index.js            # 9 currencies, presets & neutral random member pool
    ├── hooks/
    │   ├── useAudioHaptics.js          # Web Audio API ticks, chimes & thermal paper-feed sound
    │   ├── usePwaInstall.js            # beforeinstallprompt, online/offline state & SW lifecycle
    │   ├── useSplitKeyboardShortcuts.js# Global workspace shortcut listener
    │   ├── useTabs.js                  # localStorage multi-bill trip/flatmate tabs hook
    │   └── useTheme.js                 # Persistent light/dark theme hook
    ├── components/
    │   ├── AnalyticsView.jsx           # 03 Analytics KPI cards, bar & audit spreadsheet
    │   ├── BackToTop.jsx               # Scroll-to-top button
    │   ├── CustomSplitForm.jsx         # Shares, Percent & Exact Amount editors
    │   ├── EqualSplitForm.jsx          # Numeric register & quick-add denomination keys
    │   ├── Footer.jsx                  # Shortcuts pill, OFFLINE READY / OFFLINE MODE & Install trigger
    │   ├── GroupManager.jsx            # Member stepper, inline rename, UPI popover & round-up toggle
    │   ├── HelpModal.jsx               # Shortcuts & rules guide
    │   ├── HistoryView.jsx             # 04 Saved Bills archive with search, restore & Add to Tab
    │   ├── ItemizedSplitForm.jsx       # Dish list, consumer chips & per-item NO TAX toggle
    │   ├── Navbar.jsx                  # Masthead, 01–05 dock, currency, Share & Install App
    │   ├── PayerAllocationControls.jsx # Controlled single/multi-payer allocation inputs
    │   ├── ReceiptCard.jsx             # Perforated thermal check, 3D hover tilt & export deck
    │   ├── SampleReceiptsModal.jsx     # Sample receipt template loader
    │   ├── SessionHeader.jsx           # Session title, category, Scan / Paste & Save to Tab
    │   ├── SettlementLedgerView.jsx    # 02 Settlements balance matrix & per-transfer QR / Nudge
    │   ├── SettlementModal.jsx         # Quick settlement dialog with QR / Pay & Nudge
    │   ├── ShareSheetModal.jsx         # Table-Side Share Sheet with Scan-to-Join QR & payload metrics
    │   ├── SmartPasteModal.jsx         # Dual-mode OCR photo scanner & text parser modal
    │   ├── TabPickerPopover.jsx        # Save-to-Tab selector & inline creator
    │   ├── TabsView.jsx                # 05 Tabs multi-bill ledger, repayments & member UPI editor
    │   ├── TaxAndDiscount.jsx          # Vouchers, tax/GST & pre/post-discount tip basis toggle
    │   ├── TipSelector.jsx             # Stepped tip presets & custom rate input
    │   └── UpiModal.jsx                # Offline UPI QR generator, directory sync & WhatsApp nudge
    └── utils/
        ├── index.js            # Barrel exports
        ├── csv.js              # RFC-4180 CSV exporter
        ├── currency.js         # Intl.NumberFormat currency & tip formatters
        ├── math.js             # 5-mode math engine & largest-remainder reconciliation
        ├── ocr.js              # Lazy-loaded Tesseract.js worker manager
        ├── ocrPreprocess.js    # Offscreen Canvas grayscale & contrast enhancer
        ├── parser.js           # OCR-hardened receipt parser & total reconciliation
        ├── receipt.js          # Monospace WhatsApp/chat receipt & settlement formatters
        ├── settlement.js       # Net balance builder & greedy debt minimizer
        ├── shareLink.js        # Versioned UTF-8 Base64URL / deflate-raw #share= & #tab= codec
        ├── storage.js          # Safe localStorage wrappers & history entry serializer
        ├── tabs.js             # Multi-bill ledger aggregator, demo trip & CSV/chat exporters
        └── upi.js              # Per-member UPI directory, URI builder & nudge formatter
```

> **Engineering Highlights**
> - **Pure Math Engine ([`src/utils/math.js`](./src/utils/math.js)):** Zero DOM or React coupling. Every split mode funnels through `reconcileAmountsByLargestRemainder()` so allocated integer cents sum strictly to `rawTotal`, while tax-exempt items exclude only those items' discounted base from tax.
> - **Greedy Debt Minimizer ([`src/utils/settlement.js`](./src/utils/settlement.js)):** Matches largest creditor against largest debtor in a single pass to produce the minimal set of peer-to-peer transfers, driven from lifted payer state in `src/App.jsx`.
> - **Lazy-Loaded OCR Chunk ([`src/utils/ocr.js`](./src/utils/ocr.js)):** `tesseract.js` is imported strictly inside an async worker initializer (`await import("tesseract.js")`), keeping the OCR engine in its own split Vite chunk (~17 kB wrapper) until a user clicks **Scan Photo**.
> - **Deflated State Serialization ([`src/utils/shareLink.js`](./src/utils/shareLink.js)):** Encodes v2 `#share=` and `#tab=` hashes with URL-safe Base64 and optional browser-native `CompressionStream("deflate-raw")` while preserving full backward compatibility with unversioned v1 links.

---

<a id="quick-start"></a>
## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/aryanshaurya1012-collab/Quicksplit.git
cd Quicksplit

# 2. Install dependencies
npm install

# 3. Start local dev server (http://localhost:5173)
npm run dev
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server with HMR on port `5173` |
| `npm test` | Run [`scripts/verify-math.js`](./scripts/verify-math.js) (15 suites, **101 assertions**) |
| `npm run benchmark` | Run [`scripts/benchmark.js`](./scripts/benchmark.js) (10,000-op runs across math, settlement & parser) |
| `npm run build` | Build production bundle + Workbox `sw.js` & `manifest.webmanifest` into `dist/` |
| `npm run preview` | Preview the production build locally |

---

<a id="keyboard-shortcuts"></a>
## Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `1` | Switch to **01 Calculator** |
| `2` | Switch to **02 Settlements** |
| `3` | Switch to **03 Analytics** |
| `4` | Switch to **04 Saved Bills** |
| `5` | Switch to **05 Tabs** |
| `M` | Cycle split mode (`Equal` → `Items` → `Shares` → `Percent` → `Exact`) |
| `T` | Toggle Light / Dark theme |
| `C` | Copy formatted receipt summary (with confetti) |
| `S` | Save current bill to local archive |
| `R` | Reset current workspace |
| `?` | Open Help & Shortcuts modal |

---

<a id="math--privacy"></a>
## Privacy & Offline Guarantee

QuickSplit Pro executes **100% in your browser**. Bill math, `localStorage` persistence, multi-bill tabs, UPI VPAs, QR generation, PNG exports, receipt OCR, and `#share=` / `#tab=` URLs never touch a backend server. There are no accounts, no analytics scripts, and no external API requests for user data. Workbox precaches the app shell and fonts (`CacheFirst`) so it stays fast and usable offline.

---

## Contributing & License

Issues and pull requests are welcome — please run `npm test` and `npm run build` before submitting changes, and keep new math or parser logic covered in [`scripts/verify-math.js`](./scripts/verify-math.js).

Released under the **MIT License** (see `license` field in [`package.json`](./package.json)).
