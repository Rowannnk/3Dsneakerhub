// The order matters: 3D services expect front, left, back, right.
export const VIEWS = ["front", "left", "back", "right"] as const;
export type View = (typeof VIEWS)[number];

export const CONDITIONS = {
  like_new: "Like new",
  very_good: "Very good",
  good: "Good",
  worn: "Worn",
} as const;
export type Condition = keyof typeof CONDITIONS;
export const CONDITION_KEYS = Object.keys(CONDITIONS) as Condition[];

export type ConditionReport = { problem: string | null; grade: Condition; wear: { view: View; note: string }[] };

// Flat, for each pair.
export const SHIPPING_THB = 100;
/** The most pairs in one cart. */
export const MAX_PAIRS = 10;

export const formatPrice = (thb: number) => `฿${thb.toLocaleString("en-US")}`;
