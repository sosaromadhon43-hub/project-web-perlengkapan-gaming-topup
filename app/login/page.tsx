"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import BackButton from "@/components/BackButton";
import { demoAccounts, login, useSession, type Role } from "@/lib/auth";

const roles: { id: Role; label: string; home: string }[] = [
  { id: "buyer", label: "Pembeli", home: "/pembeli" },
  { id: "seller", label: "Seller", home: "/seller" },
  { id: "admin", label: "Admin", home: "/admin" },
];

function nextPath(role: Role): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    const prefix = role === "buyer" ? "/pembeli" : `/${role}`;
    if (next === prefix || next.startsWith(`${prefix}/`)) return next;
  }
  return roles.find((r) => r.id === role)?.home ?? "/pembeli";
}

export default function LoginPage() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [role, setRole] = useState<Role>("buyer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || !session) return;
    router.replace(nextPath(session.role));
  }, [ready, session, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await login(role, email, password);
      if (!res.ok) return setError(res.error);
      router.replace(nextPath(res.user.role));
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(r: Role) {
    if (!demoAccounts) return;
    setRole(r);
    setEmail(demoAccounts[r].email);
    setPassword(demoAccounts[r].password);
    setError("");
  }

  return (
    <AuthShell title="Masuk ke akun" subtitle="Masuk sebagai pembeli, seller, atau admin (terhubung ke database).">
      <BackButton href="/" label="Kembali ke landing page" />

      <div role="tablist" aria-label="Pilih peran" className="grid grid-cols-3 gap-2">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={role === r.id}
            onClick={() => {
              setRole(r.id);
              setError("");
            }}
            className={`chamfer-sm py-2.5 text-sm font-semibold ${
              role === r.id
                ? "bg-hot text-white"
                : "border border-line bg-void text-mute hover:text-ink"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm text-mute">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="mt-1.5 w-full border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
          />
        </label>

        <label className="block text-sm text-mute">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1.5 w-full border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
          />
        </label>

        {error && (
          <p role="alert" className="border border-hot/40 bg-hot/10 px-3 py-2 text-sm text-hot">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="chamfer-sm btn-glow w-full bg-hot py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Memverifikasi..." : `Masuk sebagai ${roles.find((r) => r.id === role)?.label}`}
        </button>
      </form>

      {demoAccounts && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs text-mute">Isi cepat akun demo dari database:</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => fillDemo(r.id)}
                className="border border-line bg-void py-2 text-xs font-semibold text-volt hover:border-volt"
              >
                Demo {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-5 text-center text-sm text-mute">
        Belum punya akun?{" "}
        <Link href="/register" className="font-semibold text-volt hover:underline">
          Daftar sekarang
        </Link>
      </p>
    </AuthShell>
  );
}
