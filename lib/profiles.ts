"use client";
import { useCallback, useEffect, useState } from "react";

export type StoreProfile = {
  name: string;
  description: string;
  address?: string;
  phone?: string;
  email?: string;
  logo: string;
};

type MutationPayload = { ok?: boolean; error?: string };

async function readMutation(res: Response, fallback: string): Promise<MutationPayload> {
  const payload = (await res.json().catch(() => ({}))) as MutationPayload;
  if (!res.ok || payload.ok === false || payload.error) {
    throw new Error(payload.error || fallback);
  }
  window.dispatchEvent(new Event("k7-db-profiles"));
  return payload;
}

export function useSellerProfiles() {
  const [profiles, setProfiles] = useState<Record<string, StoreProfile>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/profiles", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        profiles?: Record<string, StoreProfile>;
        error?: string;
      };
      if (!res.ok || !data.profiles) {
        setError(data.error || "Gagal memuat profil toko dari database.");
        return;
      }
      setProfiles(data.profiles);
      setError("");
    } catch {
      setError("Gagal memuat profil toko dari database.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onUpdate = () => refresh();
    window.addEventListener("k7-db-profiles", onUpdate);
    return () => window.removeEventListener("k7-db-profiles", onUpdate);
  }, [refresh]);

  return { profiles, ready, refresh, error };
}

export async function saveSellerProfile(profile: StoreProfile) {
  const res = await fetch("/api/profiles", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  return readMutation(res, "Gagal menyimpan profil toko ke database.");
}

export async function deleteSellerProfile() {
  const res = await fetch("/api/profiles", { method: "DELETE" });
  return readMutation(res, "Gagal mereset profil toko di database.");
}
