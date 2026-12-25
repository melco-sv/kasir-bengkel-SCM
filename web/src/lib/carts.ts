"use client";

import { useSyncExternalStore } from "react";

export type CartItem = {
  type: "product" | "service";
  id: number;
  quantity: number;
  /** Harga nego sebagai teks desimal; null berarti memakai harga normal. */
  customPrice: string | null;
};

export type Cart = {
  /** Sekaligus menjadi kunci checkout: satu keranjang hanya bisa terjual satu kali. */
  id: string;
  items: CartItem[];
  customer: { id: number; name: string } | null;
  vehicle: { id: number; plate: string } | null;
  discount: string;
  tax: string;
};

type State = { carts: Cart[]; active: string };

const KEY = "scm-keranjang";
const serverState: State = { carts: [emptyCart("")], active: "" };
let raw: string | null = null;
let state: State = serverState;
const listeners = new Set<() => void>();

function emptyCart(id = newId()): Cart {
  return { id, items: [], customer: null, vehicle: null, discount: "", tax: "" };
}

/** UUID v4. `crypto.randomUUID` tidak ada saat tablet membuka aplikasi lewat http://alamat-ip. */
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

function parse(text: string | null): State {
  try {
    const saved = JSON.parse(text ?? "") as State;
    if (Array.isArray(saved.carts) && saved.carts.some((cart) => cart.id === saved.active)) return saved;
  } catch {
    // Belum ada keranjang tersimpan, atau isinya rusak.
  }
  const cart = emptyCart();
  return { carts: [cart], active: cart.id };
}

/** Keranjang disimpan di perangkat, sehingga tidak hilang saat halaman dimuat ulang atau listrik padam. */
function read() {
  const saved = localStorage.getItem(KEY);
  if (state === serverState || saved !== raw) {
    raw = saved;
    state = parse(saved);
  }
  return state;
}

function write(next: State) {
  state = next;
  raw = JSON.stringify(next);
  localStorage.setItem(KEY, raw);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useCarts() {
  const { carts, active } = useSyncExternalStore(subscribe, read, () => serverState);
  const cart = carts.find((item) => item.id === active) ?? carts[0];
  return { carts, cart, ready: cart.id !== "" };
}

export function updateCart(change: (cart: Cart) => Partial<Cart>) {
  const { carts, active } = read();
  write({ active, carts: carts.map((cart) => (cart.id === active ? { ...cart, ...change(cart) } : cart)) });
}

export function openCart(id: string) {
  write({ ...read(), active: id });
}

export function addCart() {
  const cart = emptyCart();
  write({ carts: [...read().carts, cart], active: cart.id });
}

export function removeCart(id: string) {
  const { carts, active } = read();
  const left = carts.filter((cart) => cart.id !== id);
  if (left.length === 0) left.push(emptyCart());
  write({ carts: left, active: left.some((cart) => cart.id === active) ? active : left[left.length - 1].id });
}
