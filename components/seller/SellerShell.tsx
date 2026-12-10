"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout, useSession } from "@/lib/auth";

const nav = [
  { href: "/seller", label: "Dashboard", icon: "▦" },
  { href: "/seller/products", label: "Produk Saya", icon: "▣" },
  { href: "/seller/orders", label: "Pesanan", icon: "◷" },
  { href: "/seller/profile", label: "Profil Toko", icon: "◉" },
];

export default function SellerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();

  const active = (href: string) => (href === "/seller" ? pathname === "/seller" : pathname.startsWith(href));
  const onLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-void text-ink">
      <aside className="fixed left-0 top-0 hidden h-full w-64 flex-col border-r border-line bg-panel p-6 md:flex">
        <h1 className="font-display text-2xl font-bold">
          Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span>
        </h1>
        <p className="mt-2 text-xs text-mute">SELLER MANAGEMENT</p>

        <nav className="mt-10 space-y-2">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`block rounded-lg px-4 py-3 ${
                active(n.href)
                  ? "border border-hot/30 bg-hot/10 font-semibold text-hot"
                  : "text-mute hover:bg-line hover:text-ink"
              }`}
            >
              {n.icon} {n.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto">
          <div className="mb-5 rounded-lg border border-line bg-void p-4">
            <p className="truncate text-sm font-semibold">{session?.name}</p>
            <p className="mt-1 truncate text-xs text-mute">{session?.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-lg border border-red-500/30 px-4 py-3 text-left font-semibold text-red-400 hover:bg-red-500/10"
          >
            ↪ Logout
          </button>
        </div>
      </aside>

      <div className="sticky top-0 z-40 border-b border-line bg-panel p-4 md:hidden">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold">
            Kelompok 7 <span className="text-hot">Gaming and TopUp Store</span>
          </h1>
          <button type="button" onClick={onLogout} className="text-sm font-semibold text-red-400">
            Logout
          </button>
        </div>
        <nav className="mt-4 flex gap-4 overflow-x-auto text-sm">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`whitespace-nowrap ${active(n.href) ? "font-semibold text-hot" : "text-mute"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="md:ml-64">{children}</div>
    </div>
  );
}
