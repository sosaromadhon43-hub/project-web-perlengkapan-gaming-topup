"use client";
import { useCallback, useEffect, useState } from "react";
import { AUTH_EVENT, getSession } from "./auth";
import { readStore, STORE_EVENT, useStore, writeStore } from "./storage";
import type { Product } from "./data";

export type CartItem = Product & { qty: number };
const CART_KEY = "k7_cart_v2";
const EMPTY: CartItem[] = [];

function cartKey(): string {
  const session = getSession();
  return session ? `${CART_KEY}:${session.email}` : `${CART_KEY}:guest`;
}

function useCartKey(): string {
  const [key, setKey] = useState(cartKey);
  useEffect(() => {
    const sync = () => setKey(cartKey());
    sync();
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener(STORE_EVENT, sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener(STORE_EVENT, sync);
    };
  }, []);
  return key;
}

export function useCart() {
  const key = useCartKey();
  const { value: items, ready } = useStore<CartItem[]>(key, EMPTY);
  const [syncNotice, setSyncNotice] = useState("");

  useEffect(() => {
    setSyncNotice("");
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    let active = true;

    async function syncWithCatalog() {
      try {
        const res = await fetch("/api/products", { cache: "no-store" });
        if (!res.ok) throw new Error("Gagal memuat katalog produk.");
        const data = (await res.json().catch(() => ({}))) as {
          products?: Product[];
          error?: string;
        };
        if (!Array.isArray(data.products)) {
          throw new Error(data.error || "Respons katalog produk tidak valid.");
        }

        const current = readStore<CartItem[]>(key, []);
        if (current.length === 0) return;

        const freshById = new Map(data.products.map((product) => [product.id, product]));
        const previousById = new Map(current.map((item) => [item.id, item]));
        const removedNames: string[] = [];
        const adjustedNames: string[] = [];

        const next = current.flatMap((item) => {
          const fresh = freshById.get(item.id);
          if (!fresh) {
            removedNames.push(item.name);
            return [];
          }
          const stock = Math.max(0, Number(fresh.stock ?? 0));
          if (stock === 0) {
            removedNames.push(`${item.name} (stok habis)`);
            return [];
          }
          const qty = Math.min(item.qty, stock);
          const updated: CartItem = { ...fresh, qty };
          delete updated.media;

          const previous = previousById.get(item.id);
          if (
            !previous ||
            previous.name !== updated.name ||
            previous.price !== updated.price ||
            previous.qty !== updated.qty ||
            previous.stock !== updated.stock ||
            previous.sellerEmail !== updated.sellerEmail
          ) {
            adjustedNames.push(updated.name);
          }
          return [updated];
        });

        const changed =
          next.length !== current.length ||
          next.some((item) => {
            const previous = previousById.get(item.id);
            return (
              !previous ||
              previous.name !== item.name ||
              previous.price !== item.price ||
              previous.qty !== item.qty ||
              previous.stock !== item.stock ||
              previous.sellerEmail !== item.sellerEmail
            );
          });
        if (changed) writeStore(key, next);

        const messages: string[] = [];
        if (removedNames.length) {
          messages.push(
            `Produk tidak tersedia dan dihapus dari keranjang: ${removedNames.join(", ")}.`
          );
        }
        if (adjustedNames.length) {
          messages.push(
            `Data ${Array.from(new Set(adjustedNames)).join(", ")} disesuaikan dengan katalog terbaru.`
          );
        }
        if (active && messages.length) setSyncNotice(messages.join(" "));
      } catch (err) {
        console.error("Gagal menyinkronkan keranjang dengan katalog:", err);
        if (active) {
          setSyncNotice(
            "Gagal menyinkronkan keranjang dengan katalog. Harga akan diverifikasi ulang saat checkout."
          );
        }
      }
    }

    void syncWithCatalog();
    window.addEventListener("k7-db-products", syncWithCatalog);
    return () => {
      active = false;
      window.removeEventListener("k7-db-products", syncWithCatalog);
    };
  }, [key, ready]);

  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const clear = useCallback(() => {
    writeStore(key, []);
    setSyncNotice("");
  }, [key]);

  return { items, ready, count, subtotal, clear, syncNotice };
}

export function addToCart(product: Product, qty = 1) {
  const stock = Math.max(0, Number(product.stock ?? 0));
  if (!Number.isSafeInteger(qty) || qty <= 0) throw new Error("Jumlah produk tidak valid.");
  if (stock === 0) throw new Error(`Stok '${product.name}' habis.`);

  const key = cartKey();
  const items = readStore<CartItem[]>(key, []);
  const idx = items.findIndex((i) => i.id === product.id);
  const nextQty = (idx >= 0 ? items[idx].qty : 0) + qty;
  if (nextQty > stock) throw new Error(`Stok '${product.name}' tidak mencukupi.`);

  const cartProduct = { ...product };
  delete cartProduct.media;
  if (idx >= 0) {
    items[idx] = { ...cartProduct, qty: nextQty };
  } else {
    items.push({ ...cartProduct, qty });
  }
  writeStore(key, items);
}

export function setQty(productId: number, qty: number) {
  const key = cartKey();
  const items = readStore<CartItem[]>(key, []);
  const item = items.find((i) => i.id === productId);
  const stock = Math.max(0, Number(item?.stock ?? 0));
  const nextQty = Math.min(qty, stock);

  if (nextQty <= 0) {
    writeStore(key, items.filter((i) => i.id !== productId));
  } else {
    writeStore(
      key,
      items.map((i) => (i.id === productId ? { ...i, qty: nextQty } : i))
    );
  }
}

export function removeFromCart(productId: number) {
  const key = cartKey();
  const items = readStore<CartItem[]>(key, []);
  writeStore(key, items.filter((i) => i.id !== productId));
}

export function clearCart() {
  writeStore(cartKey(), []);
}
