"use client";
import { useCallback, useEffect, useState } from "react";
import type { Product, ProductMedia } from "./data";

type MutationPayload = { ok?: boolean; error?: string };

async function readMutation(res: Response, fallback: string): Promise<MutationPayload> {
  const payload = (await res.json().catch(() => ({}))) as MutationPayload;
  if (!res.ok || payload.ok === false || payload.error) {
    throw new Error(payload.error || fallback);
  }
  window.dispatchEvent(new Event("k7-db-products"));
  return payload;
}

export function useAllProducts() {
  const [all, setAll] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/products?includeHidden=1", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        products?: Product[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.products)) {
        setError(data.error || "Gagal memuat produk dari database.");
        return;
      }
      setAll(data.products);
      setError("");
    } catch {
      setError("Gagal memuat produk dari database.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onUpdate = () => refresh();
    window.addEventListener("k7-db-products", onUpdate);
    return () => window.removeEventListener("k7-db-products", onUpdate);
  }, [refresh]);

  return { all, ready, refresh, error };
}

export function useProducts() {
  const { all, ready, refresh, error } = useAllProducts();
  const products = all.filter((p) => !p.hidden);
  return { products, ready, refresh, error };
}

export async function createProductApi(payload: {
  slug: string;
  cat: string;
  name: string;
  price: number;
  desc: string;
  tag: string;
  tint: string;
  image?: string;
  media?: ProductMedia[];
  stock?: number;
}) {
  const res = await fetch("/api/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readMutation(res, "Gagal menyimpan produk ke database.");
}

export async function updateProductApi(
  id: number,
  payload: Partial<Product> & { sellerEmail?: string; media?: ProductMedia[] }
) {
  const res = await fetch(`/api/products/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readMutation(res, "Gagal memperbarui produk di database.");
}

export async function setProductHidden(id: number, hidden: boolean) {
  await updateProductApi(id, { hidden });
}

export async function removeProduct(id: number) {
  const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
  return readMutation(res, "Gagal menghapus produk dari database.");
}
