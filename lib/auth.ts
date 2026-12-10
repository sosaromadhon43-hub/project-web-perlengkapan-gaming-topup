"use client";
import { useCallback, useEffect, useState } from "react";
import { readStore, STORE_EVENT, writeStore } from "./storage";

export type Role = "buyer" | "seller" | "admin";
export type SessionUser = { name: string; email: string; role: Role };
export type UserRecord = SessionUser & {
  demo?: boolean;
  createdAt?: string;
  phone?: string;
  photo?: string;
};

const SESSION_KEY = "k7_session_v2";
export const AUTH_EVENT = "k7-auth-change";

export const demoAccounts: Record<Role, { email: string; password: string }> | null =
  process.env.NEXT_PUBLIC_SHOW_DEMO === "true"
    ? {
        buyer: { email: "buyer@kelompok7.test", password: "demo123" },
        seller: { email: "seller@kelompok7.test", password: "demo123" },
        admin: { email: "admin@kelompok7.test", password: "demo123" },
      }
    : null;

export function useSession() {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setSession(null);
        if (typeof window !== "undefined") window.localStorage.removeItem(SESSION_KEY);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { user?: SessionUser };
      setSession(data.user ?? null);
    } catch {
      setSession(readStore<SessionUser | null>(SESSION_KEY, null));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onAuth = () => void refresh();
    const onStore = (e: Event) => {
      if ((e as CustomEvent<{ key?: string }>).detail?.key === SESSION_KEY) void refresh();
    };
    window.addEventListener(AUTH_EVENT, onAuth);
    window.addEventListener(STORE_EVENT, onStore);
    return () => {
      window.removeEventListener(AUTH_EVENT, onAuth);
      window.removeEventListener(STORE_EVENT, onStore);
    };
  }, [refresh]);

  return { session, ready, refresh };
}

export async function login(
  role: Role,
  email: string,
  password: string
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || "Login gagal." };
    }
    writeStore(SESSION_KEY, data.user);
    window.dispatchEvent(new Event(AUTH_EVENT));
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: "Gagal terhubung ke server database." };
  }
}

export async function register(
  name: string,
  email: string,
  password: string,
  role: "buyer" | "seller"
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || "Registrasi gagal." };
    }
    writeStore(SESSION_KEY, data.user);
    window.dispatchEvent(new Event(AUTH_EVENT));
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: "Gagal terhubung ke server database." };
  }
}

export async function logout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {}
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function getSession(): SessionUser | null {
  return readStore<SessionUser | null>(SESSION_KEY, null);
}

export function useUsers() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { users?: UserRecord[]; error?: string };
      if (!res.ok || !Array.isArray(data.users)) {
        setError(data.error || "Gagal memuat pengguna dari database.");
        return;
      }
      setUsers(data.users);
      setError("");
    } catch {
      setError("Gagal memuat pengguna dari database.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onUpdate = () => void refresh();
    window.addEventListener("k7-db-users", onUpdate);
    return () => window.removeEventListener("k7-db-users", onUpdate);
  }, [refresh]);

  return { users, ready, error, refresh };
}

export async function removeUser(email: string) {
  const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`, { method: "DELETE" });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok || data.error) throw new Error(data.error || "Gagal menghapus pengguna.");
  for (const event of ["k7-db-users", "k7-db-products", "k7-db-orders", "k7-db-profiles"]) {
    window.dispatchEvent(new Event(event));
  }
}
