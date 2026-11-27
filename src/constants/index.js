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

// Group Archetypes for diverse party dynamics
export const GROUP_ARCHETYPES = [
  {
    id: "friends",
    label: "Friends",
    icon: "👥",
    prefix: "Friend",
    names: ["Friend 1", "Friend 2", "Friend 3", "Friend 4", "Friend 5", "Friend 6", "Friend 7", "Friend 8"]
  },
  {
    id: "family",
    label: "Family",
    icon: "🏠",
    prefix: "Family",
    names: ["Mom", "Dad", "Sibling 1", "Sibling 2", "Grandparent", "Aunt", "Uncle", "Cousin"]
  },
  {
    id: "date",
    label: "Date Night",
    icon: "🥂",
    prefix: "Partner",
    names: ["You", "Date"]
  },
  {
    id: "colleagues",
    label: "Colleagues",
    icon: "💼",
    prefix: "Colleague",
    names: ["Colleague 1", "Colleague 2", "Colleague 3", "Colleague 4", "Lead", "Manager", "Designer", "Engineer"]
  },
  {
    id: "strangers",
    label: "Strangers",
    icon: "🎲",
    prefix: "Person",
    names: ["Person 1", "Person 2", "Person 3", "Person 4", "Person 5", "Person 6", "Person 7", "Person 8"]
  },
  {
    id: "roommates",
    label: "Flatmates",
    icon: "🛋️",
    prefix: "Roomie",
    names: ["Roomie 1", "Roomie 2", "Roomie 3", "Roomie 4", "Roomie 5", "Roomie 6", "Roomie 7", "Roomie 8"]
  }
];

// Craft Studio Palette: Terracotta, Forest Teal, Warm Ochre, Cobalt Ink
// Neutral default names (no personal data)
export const DEFAULT_FRIENDS = [
  { id: "p1", name: "Friend 1", color: "#e05332", paid: true },
  { id: "p2", name: "Friend 2", color: "#0d9488", paid: false },
  { id: "p3", name: "Friend 3", color: "#d97706", paid: false },
  { id: "p4", name: "Friend 4", color: "#2563eb", paid: false }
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
