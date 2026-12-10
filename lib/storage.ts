"use client";
import { useCallback, useEffect, useState } from "react";

export const STORE_EVENT = "k7-store-change";

export function readStore<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { key } }));
}

export function useStore<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);

  const sync = useCallback(() => {
    setValue(readStore(key, fallback));
    setReady(true);
  }, [key, fallback]);

  useEffect(() => {
    sync();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === key) sync();
    };
    const onLocal = (e: Event) => {
      const custom = e as CustomEvent<{ key?: string }>;
      if (!custom.detail?.key || custom.detail.key === key) sync();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(STORE_EVENT, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(STORE_EVENT, onLocal);
    };
  }, [key, sync]);

  return { value, ready, refresh: sync };
}
