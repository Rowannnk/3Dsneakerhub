"use client";
import type { Delivery } from "./checkout";

// Kept in this tab until the order is paid, and only shown to the person who typed it.
const key = (userId: string) => `sneakerx-delivery-${userId}`;

export function readDelivery(userId: string): Partial<Delivery> {
  try {
    return JSON.parse(sessionStorage.getItem(key(userId)) ?? "{}");
  } catch {
    return {};
  }
}

export const saveDelivery = (userId: string, form: HTMLFormElement) => {
  const { name, phone, address } = Object.fromEntries(new FormData(form));
  sessionStorage.setItem(key(userId), JSON.stringify({ name, phone, address }));
};

export const clearDelivery = (userId: string) => sessionStorage.removeItem(key(userId));
