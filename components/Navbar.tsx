"use client";
import { useState } from "react";
import Link from "next/link";
import { logout, useSession, type Role } from "@/lib/auth";

const links = [
  { href: "#topup", label: "Top Up" },
  { href: "#produk", label: "Produk" },
  { href: "#kenapa", label: "Kenapa Kelompok 7 Gaming and TopUp Store" },
];

const home: Record<Role, string> = { buyer: "/pembeli", seller: "/seller", admin: "/admin" };

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { session } = useSession();

  return (
    <header className="sticky top-0 z-50 border-b border-line/60 bg-void/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="font-display text-xl font-bold tracking-wide">
          Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span>
        </Link>
        <ul className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-sm font-medium text-mute hover:text-volt">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-3 md:flex">
          {session ? (
            <>
              <Link href={home[session.role]} className="px-3 py-2 text-sm font-medium text-ink hover:text-volt">
                Dashboard {session.role}
              </Link>
              <button
                type="button"
                onClick={() => void logout().then(() => window.location.assign("/"))}
                className="border border-line px-3 py-2 text-sm font-medium text-mute hover:text-hot"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="px-3 py-2 text-sm font-medium text-ink hover:text-volt">
                Masuk
              </Link>
              <Link href="/register" className="chamfer-sm btn-glow bg-hot px-5 py-2 text-sm font-semibold text-white">
                Daftar
              </Link>
            </>
          )}
        </div>
        <button
          type="button"
          aria-label="Buka menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 md:hidden"
        >
          <span className="h-0.5 w-6 bg-ink" />
          <span className="h-0.5 w-6 bg-ink" />
          <span className="h-0.5 w-6 bg-ink" />
        </button>
      </nav>
      {open && (
        <div className="animate-slide-down border-t border-line/60 bg-void px-5 pb-5 md:hidden">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-mute">
              {l.label}
            </a>
          ))}
          {session ? (
            <>
              <Link href={home[session.role]} onClick={() => setOpen(false)} className="chamfer-sm mt-2 block bg-volt py-3 text-center font-semibold text-void">
                Dashboard {session.role}
              </Link>
              <button
                type="button"
                onClick={() => void logout().then(() => window.location.assign("/"))}
                className="mt-2 block w-full py-2 text-center text-sm text-mute"
              >
                Keluar
              </button>
            </>
          ) : (
            <Link href="/login" onClick={() => setOpen(false)} className="chamfer-sm mt-2 block bg-hot py-3 text-center font-semibold text-white">
              Masuk / Daftar
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
