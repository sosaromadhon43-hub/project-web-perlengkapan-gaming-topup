"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import BackButton from "@/components/BackButton";
import { register, useSession } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || !session) return;
    router.replace(session.role === "seller" ? "/seller" : "/pembeli");
  }, [ready, session, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) return setError("Password minimal 6 karakter.");
    if (password !== confirm) return setError("Konfirmasi password tidak cocok.");

    setLoading(true);
    try {
      const res = await register(name, email, password, role);
      if (!res.ok) return setError(res.error);
      router.push(role === "seller" ? "/seller" : "/pembeli");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Buat akun baru" subtitle="Daftar sebagai pembeli atau seller dan simpan langsung ke database.">
      <BackButton href="/" label="Kembali ke landing page" />

      <div role="tablist" aria-label="Pilih tipe akun" className="grid grid-cols-2 gap-2">
        {(
          [
            ["buyer", "Akun Pembeli"],
            ["seller", "Akun Seller"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={role === id}
            onClick={() => setRole(id)}
            className={`chamfer-sm py-2.5 text-sm font-semibold ${
              role === id
                ? "bg-hot text-white"
                : "border border-line bg-void text-mute hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm text-mute">
          Nama lengkap / Nama toko
          <input
            required
            minLength={3}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Rizky Pratama"
            className="mt-1.5 w-full border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
          />
        </label>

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
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 6 karakter"
            className="mt-1.5 w-full border border-line bg-void px-4 py-3 text-ink focus:border-volt focus:outline-none"
          />
        </label>

        <label className="block text-sm text-mute">
          Konfirmasi password
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Ulangi password"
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
          {loading ? "Mendaftarkan..." : "Daftar sekarang"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-mute">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-volt hover:underline">
          Masuk
        </Link>
      </p>
    </AuthShell>
  );
}
