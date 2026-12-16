"use client";
import { useSyncExternalStore } from "react";
import { MAX_PAIRS } from "./catalog";

const KEY = "sneakerx-cart";
const CHANGED = "sneakerx-cart-changed";
const EMPTY: string[] = [];

let stored: string | null = null;
let ids = EMPTY;

// The same array is returned until the cart changes, which React needs.
function read() {
  const now = localStorage.getItem(KEY);
  if (now === stored) return ids;
  stored = now;
  try {
    const value: unknown = JSON.parse(now ?? "[]");
    ids = Array.isArray(value) ? value.filter((id) => typeof id === "string") : EMPTY;
  } catch {
    ids = EMPTY;
  }
  return ids;
}

function write(next: string[]) {
  localStorage.setItem(KEY, JSON.stringify(next));
  dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  addEventListener(CHANGED, onChange);
  addEventListener("storage", onChange);
  return () => {
    removeEventListener(CHANGED, onChange);
    removeEventListener("storage", onChange);
  };
}

/** The ids of the pairs in this browser's cart. Null until the page has loaded. */
export const useCart = () => useSyncExternalStore<string[] | null>(subscribe, read, () => null);
export const addToCart = (id: string) => write([...read().filter((x) => x !== id), id].slice(-MAX_PAIRS));
export const removeFromCart = (gone: string[]) => write(read().filter((id) => !gone.includes(id)));
