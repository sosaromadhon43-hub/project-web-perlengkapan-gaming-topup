"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth";
import { rupiah } from "@/lib/data";
import { effectiveStatus, sellerItems, useOrders } from "@/lib/orders";
import { useAllProducts } from "@/lib/products";

export default function SellerDashboardPage() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const { all: allProducts, ready: productsReady } = useAllProducts();
  const { orders, ready: ordersReady } = useOrders();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !sessionReady) return;
    if (!session || session.role !== "seller") {
      router.replace("/login");
    }
  }, [mounted, session, sessionReady, router]);

  if (!mounted || !sessionReady || !productsReady || !ordersReady || !session || session.role !== "seller") {
    return <div className="grid min-h-screen place-items-center text-mute">Memuat dashboard...</div>;
  }

  const email = session.email;
  const activeProducts = allProducts.filter((p) => p.sellerEmail === email && !p.hidden);
  const myOrders = orders.filter((o) => sellerItems(o, email).length > 0);
  const paidOrders = myOrders.filter((o) => effectiveStatus(o) === "paid");
  const totalRevenue = paidOrders.reduce(
    (sum, o) =>
      sum +
      sellerItems(o, email)
        .filter((item) => item.shipStatus !== "dibatalkan")
        .reduce((itemSum, item) => itemSum + item.qty * item.price, 0),
    0
  );
  const needToShip = paidOrders.filter(
    (o) => (o.shipStatus?.[email] ?? "diproses") === "diproses"
  ).length;
  const lowStock = activeProducts.filter((p) => Number(p.stock ?? 0) <= 5).length;

  return (
    <main className="min-h-screen bg-void p-5 text-ink md:p-8">
      <div className="animate-fade-up">
        <p className="text-sm font-semibold text-hot">SELLER MANAGEMENT</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Dashboard Seller</h1>
        <p className="mt-2 text-sm text-mute">
          Selamat datang, <span className="font-semibold text-ink">{session.name}</span>. Ringkasan toko dari database.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">Produk Aktif</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-volt">{activeProducts.length}</h2>
          </div>
          <div className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">Pesanan Lunas</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-hot">{paidOrders.length}</h2>
          </div>
          <div className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">Total Pendapatan</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-gold">{rupiah(totalRevenue)}</h2>
          </div>
          <div className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">Perlu dikirim</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-hot">{needToShip}</h2>
          </div>
          <div className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">Stok menipis</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-gold">{lowStock}</h2>
          </div>
        </div>
      </div>
    </main>
  );
}
