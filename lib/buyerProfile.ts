"use client";
import { useCallback, useEffect, useState } from "react";
import { AUTH_EVENT } from "./auth";

export const BUYER_PROFILE_EVENT = "k7-db-buyer-profile";

export type BuyerProfile = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  photo: string;
};

const emptyProfile: BuyerProfile = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  photo: "",
};

type MutationPayload = { ok?: boolean; error?: string };

async function readMutation(
  res: Response,
  fallback: string,
  events: string[] = []
): Promise<MutationPayload> {
  const payload = (await res.json().catch(() => ({}))) as MutationPayload;
  if (!res.ok || payload.ok === false || payload.error) {
    throw new Error(payload.error || fallback);
  }
  for (const event of events) window.dispatchEvent(new Event(event));
  return payload;
}

export function useBuyerProfile() {
  const [profile, setProfile] = useState<BuyerProfile>(emptyProfile);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/buyer-profile", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: BuyerProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setError(data.error || "Gagal memuat profil pembeli dari database.");
        return;
      }
      setProfile(data.profile);
      setError("");
    } catch {
      setError("Gagal memuat profil pembeli dari database.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onUpdate = () => void refresh();
    window.addEventListener(BUYER_PROFILE_EVENT, onUpdate);
    return () => window.removeEventListener(BUYER_PROFILE_EVENT, onUpdate);
  }, [refresh]);

  return { profile, ready, error, refresh };
}

export async function saveBuyerProfile(input: Partial<BuyerProfile>) {
  const res = await fetch("/api/buyer-profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return readMutation(res, "Gagal menyimpan profil pembeli ke database.", [
    BUYER_PROFILE_EVENT,
    AUTH_EVENT,
  ]);
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const res = await fetch("/api/auth/password", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return readMutation(res, "Gagal mengubah password.");
}
