---
name: quicksplit-standards
description: Project architecture, financial math invariants, offline privacy rules, and Industrial Craft UI standards for QuickSplit Pro. Use when editing math, settlements, share links, receipt parsing, or UI components in this repo.
---

# QuickSplit Pro Engineering Standards

## Non-Negotiable Invariants
1. **100% Offline & Zero-Backend**: Never add external API calls, telemetry, or server dependencies. QR codes, share links, exports, and calculations must stay client-side.
2. **Exact Cent Reconciliation**: When `roundUp` is `false`, `sum(breakdown.totalShare)` must equal `rawTotal` to the exact cent using largest-remainder reconciliation.
3. **Single Source of Truth**: Payer state (`payerMode`, `singlePayerId`, `friends[].paidAmount`) lives in `src/App.jsx` and flows down to all views, modals, history, and `#share=` links.
4. **Backward-Compatible Share Links**: Any change to `src/utils/shareLink.js` must still decode older unversioned `#share=` hashes cleanly.
5. **Industrial Craft Aesthetic**: Preserve the tactile thermal-register palette (`#f5f2eb`, `#1f1d1a`, `#e05332`, `#0d9488`), Space Grotesk / Manrope / Space Mono typography, and dark-mode parity. Do not introduce generic purple gradients or SaaS card bloat.

## Verification Gate
Before finishing any code change:
1. Add or update assertions in `scripts/verify-math.js` for any math, settlement, parser, or share-link change.
2. Run `npm test` and confirm all assertions pass.
3. Run `npm run build` and confirm a clean Vite production build.
