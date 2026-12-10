"use client";

import { useCallback, useEffect, useState } from "react";
import type { TopupPack } from "./topup";

type PackMutationInput = {
  gameId: string;
  label: string;
  price: number;
  sortOrder?: number;
};

type PackPatch = Partial<{
  label: string;
  price: number;
  active: boolean;
  sortOrder: number;
}>;

type MutationPayload = { ok?: boolean; error?: string };

async function readTopupMutation(res: Response, fallback: string): Promise<MutationPayload> {
  const payload = (await res.json().catch(() => ({}))) as MutationPayload;
  if (!res.ok || payload.ok === false || payload.error) {
    throw new Error(payload.error || fallback);
  }
  window.dispatchEvent(new Event("k7-db-topup"));
  return payload;
}

export function useTopupPacks(includeInactive = false) {
  const [packs, setPacks] = useState<TopupPack[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const url = includeInactive ? "/api/topup-packs?includeInactive=1" : "/api/topup-packs";
      const res = await fetch(url, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { packs?: TopupPack[]; error?: string };
      if (!res.ok || !Array.isArray(data.packs)) {
        setPacks([]);
        setError(data.error || "Gagal memuat paket top up dari database.");
        return;
      }
      setPacks(data.packs);
      setError("");
    } catch {
      setPacks([]);
      setError("Gagal memuat paket top up dari database.");
    } finally {
      setReady(true);
    }
  }, [includeInactive]);

  useEffect(() => {
    void refresh();
    const onUpdate = () => void refresh();
    const onFocus = () => void refresh();
    window.addEventListener("k7-db-topup", onUpdate);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("k7-db-topup", onUpdate);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  return { packs, ready, error, refresh };
}

export async function createTopupPack(input: PackMutationInput) {
  const res = await fetch("/api/topup-packs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return readTopupMutation(res, "Gagal menambah paket top up di database.");
}

export async function updateTopupPack(id: number, patch: PackPatch) {
  const res = await fetch(`/api/topup-packs/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return readTopupMutation(res, "Gagal memperbarui paket top up di database.");
}

export async function deleteTopupPack(id: number) {
  const res = await fetch(`/api/topup-packs/${id}`, { method: "DELETE" });
  return readTopupMutation(res, "Gagal menghapus paket top up dari database.");
}
