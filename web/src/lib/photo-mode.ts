"use client";

import { useSyncExternalStore } from "react";

const KEY = "kasir-foto";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Pilihan menampilkan foto di kasir. Disimpan per perangkat, jadi tablet dan komputer bisa berbeda. */
export function usePhotoMode() {
  const photos = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === "1",
    () => false,
  );
  function setPhotos(on: boolean) {
    localStorage.setItem(KEY, on ? "1" : "0");
    listeners.forEach((listener) => listener());
  }
  return [photos, setPhotos] as const;
}
