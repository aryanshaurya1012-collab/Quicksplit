export const CURRENCIES = {
  INR: { code: "INR", symbol: "₹", label: "INR (₹) — India", locale: "en-IN", decimals: 2, flag: "🇮🇳" },
  USD: { code: "USD", symbol: "$", label: "USD ($) — United States", locale: "en-US", decimals: 2, flag: "🇺🇸" },
  EUR: { code: "EUR", symbol: "€", label: "EUR (€) — Eurozone", locale: "en-IE", decimals: 2, flag: "🇪🇺" },
  GBP: { code: "GBP", symbol: "£", label: "GBP (£) — United Kingdom", locale: "en-GB", decimals: 2, flag: "🇬🇧" },
  CAD: { code: "CAD", symbol: "CA$", label: "CAD (CA$) — Canada", locale: "en-CA", decimals: 2, flag: "🇨🇦" },
  AUD: { code: "AUD", symbol: "A$", label: "AUD (A$) — Australia", locale: "en-AU", decimals: 2, flag: "🇦🇺" },
  JPY: { code: "JPY", symbol: "¥", label: "JPY (¥) — Japan", locale: "ja-JP", decimals: 0, flag: "🇯🇵" },
  SGD: { code: "SGD", symbol: "S$", label: "SGD (S$) — Singapore", locale: "en-SG", decimals: 2, flag: "🇸🇬" },
  AED: { code: "AED", symbol: "AED", label: "AED (د.إ) — UAE", locale: "en-AE", decimals: 2, flag: "🇦🇪" }
};

export const DEFAULT_CURRENCY = "INR";

export const TIP_PRESETS = [0, 5, 10, 15, 18, 20, 25];

export const QUICK_ADD_AMOUNTS = {
  INR: [50, 100, 200, 500, 1000],
  USD: [5, 10, 20, 50, 100],
  EUR: [5, 10, 20, 50, 100],
  GBP: [5, 10, 20, 50, 100],
  CAD: [5, 10, 20, 50, 100],
  AUD: [5, 10, 20, 50, 100],
  JPY: [500, 1000, 2000, 5000],
  SGD: [5, 10, 20, 50, 100],
  AED: [20, 50, 100, 200]
};

export const RANDOM_NAME_POOL = [
  "Alex",
  "Maya",
  "Jordan",
  "Sam",
  "Liam",
  "Chloe",
  "Noah",
  "Zara",
  "Leo",
  "Elena",
  "Kai",
  "Nora",
  "Owen",
  "Ruby",
  "Milo",
  "Iris"
];

export const AVATAR_COLORS = [
  "#e05332", // Terracotta
  "#0d9488", // Forest Teal
  "#d97706", // Amber Ochre
  "#2563eb", // Cobalt Ink
  "#059669", // Emerald Sage
  "#c2410c", // Burnt Rust
  "#4d7c0f", // Warm Olive
  "#334155", // Slate Ink
  "#b91c1c", // Brick Red
  "#78350f"  // Warm Walnut
];

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandomUnusedName(existingFriends = [], indexFallback = 0) {
  const used = new Set(existingFriends.map((f) => String(f.name || "").toLowerCase()));
  const available = shuffleArray(RANDOM_NAME_POOL).filter((n) => !used.has(n.toLowerCase()));
  return available[0] || `Member ${indexFallback + 1}`;
}

export function createRandomFriends(count = 4) {
  const picked = shuffleArray(RANDOM_NAME_POOL);
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: picked[i] || `Member ${i + 1}`,
    color: AVATAR_COLORS[i % AVATAR_COLORS.length],
    paid: i === 0,
    paidAmount: 0
  }));
}

// Deterministic fallback roster (zero personal/local names)
export const DEFAULT_FRIENDS = [
  { id: "p1", name: "Alex", color: "#e05332", paid: true, paidAmount: 0 },
  { id: "p2", name: "Maya", color: "#0d9488", paid: false, paidAmount: 0 },
  { id: "p3", name: "Jordan", color: "#d97706", paid: false, paidAmount: 0 },
  { id: "p4", name: "Sam", color: "#2563eb", paid: false, paidAmount: 0 }
];
