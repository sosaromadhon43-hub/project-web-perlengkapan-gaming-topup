"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout, useSession } from "@/lib/auth";
import { useBuyerProfile } from "@/lib/buyerProfile";
import { useCart } from "@/lib/cart";
import { categories } from "@/lib/data";

const main = [
  { href: "/pembeli", label: "Beranda" },
  { href: "/pembeli/topup", label: "Top Up Game" },
  { href: "/pembeli/produk?kategori=headset", label: "Headset" },
  { href: "/pembeli/produk?kategori=mouse", label: "Mouse" },
  { href: "/pembeli/produk?kategori=keyboard", label: "Keyboard" },
];
const more = categories.filter((c) => !["headset", "mouse", "keyboard"].includes(c.slug));

function UserAvatar({ name, photo }: { name: string; photo: string }) {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden bg-hot text-xs font-bold text-white">
      {photo ? (
        <img src={photo} alt="" aria-hidden="true" className="h-full w-full object-cover" />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}

export default function BuyerNavbar() {
  const [mobile, setMobile] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();
  const { profile } = useBuyerProfile();
  const { count } = useCart();

  const linkCls = (href: string) =>
    `text-sm font-medium hover:text-volt ${
      pathname === href.split("?")[0] && !href.includes("?") ? "text-volt" : "text-mute"
    }`;

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="no-print sticky top-0 z-50 border-b border-line/60 bg-void/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/pembeli" className="font-display text-xl font-bold tracking-wide">
          Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span>
        </Link>

        <ul className="hidden items-center gap-6 lg:flex">
          {main.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={linkCls(l.href)}>
                {l.label}
              </Link>
            </li>
          ))}
          <li className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen(!moreOpen)}
              aria-expanded={moreOpen}
              className="text-sm font-medium text-mute hover:text-volt"
            >
              Lainnya
            </button>
            {moreOpen && (
              <div className="chamfer-sm animate-slide-down absolute left-0 top-9 w-44 border border-line bg-panel py-2">
                {more.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/pembeli/produk?kategori=${c.slug}`}
                    onClick={() => setMoreOpen(false)}
                    className="block px-4 py-2 text-sm text-mute hover:text-volt"
                  >
                    {c.label}
                  </Link>
                ))}
                <Link
                  href="/pembeli/produk"
                  onClick={() => setMoreOpen(false)}
                  className="block border-t border-line/60 px-4 py-2 text-sm text-ink hover:text-volt"
                >
                  Semua produk
                </Link>
              </div>
            )}
          </li>
        </ul>

        <div className="flex items-center gap-2">
          <Link
            href="/pembeli/keranjang"
            aria-label={`Keranjang, ${count} barang`}
            className="relative flex h-10 w-10 items-center justify-center text-ink hover:text-volt"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="18" cy="20" r="1.5" />
              <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" />
            </svg>
            {count > 0 && (
              <span key={count} className="animate-bump absolute right-0 top-0 min-w-5 bg-hot px-1 text-center text-[11px] font-bold leading-5 text-white">
                {count}
              </span>
            )}
          </Link>

          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => setUserOpen(!userOpen)}
              aria-expanded={userOpen}
              className="chamfer-sm flex items-center gap-2 border border-line bg-panel px-3 py-2 text-sm font-medium hover:text-volt"
            >
              <UserAvatar name={session?.name ?? ""} photo={profile.photo} />
              <span className="max-w-24 truncate">{session?.name}</span>
            </button>
            {userOpen && (
              <div className="chamfer-sm animate-slide-down absolute right-0 top-12 w-48 border border-line bg-panel py-2">
                <Link href="/pembeli/pesanan" onClick={() => setUserOpen(false)} className="block px-4 py-2 text-sm text-mute hover:text-volt">
                  Pesanan saya
                </Link>
                <Link href="/pembeli/profil" onClick={() => setUserOpen(false)} className="block px-4 py-2 text-sm text-mute hover:text-volt">
                  Profil Saya
                </Link>
                <Link href="/" onClick={() => setUserOpen(false)} className="block px-4 py-2 text-sm text-mute hover:text-volt">
                  Landing page
                </Link>
                <button
                  type="button"
                  onClick={onLogout}
                  className="block w-full px-4 py-2 text-left text-sm text-mute hover:text-hot"
                >
                  Keluar
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Buka menu"
            aria-expanded={mobile}
            onClick={() => setMobile(!mobile)}
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden"
          >
            <span className="h-0.5 w-6 bg-ink" />
            <span className="h-0.5 w-6 bg-ink" />
            <span className="h-0.5 w-6 bg-ink" />
          </button>
        </div>
      </nav>

      {mobile && (
        <div className="animate-slide-down border-t border-line/60 bg-void px-5 pb-5 lg:hidden">
          {[
            ...main,
            ...more.map((c) => ({ href: `/pembeli/produk?kategori=${c.slug}`, label: c.label })),
            { href: "/pembeli/pesanan", label: "Pesanan saya" },
            { href: "/pembeli/profil", label: "Profil Saya" },
            { href: "/", label: "Landing page" },
          ].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMobile(false)} className="block py-3 text-mute">
              {l.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="chamfer-sm mt-2 flex w-full items-center justify-center gap-2 bg-line px-4 py-3 text-center font-semibold"
          >
            <UserAvatar name={session?.name ?? ""} photo={profile.photo} />
            Keluar ({session?.name})
          </button>
        </div>
      )}
    </header>
  );
}
