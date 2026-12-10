"use client";
import Link from "next/link";
import PageHead from "@/components/admin/PageHead";
import StatusBadge from "@/components/pembeli/StatusBadge";
import { useUsers } from "@/lib/auth";
import { rupiah } from "@/lib/data";
import { effectiveStatus, useOrders } from "@/lib/orders";
import { useAllProducts } from "@/lib/products";
import { buildLastNDays } from "@/lib/report";

export default function AdminDashboard() {
  const {
    orders,
    ready: oReady,
    error: oError,
    refresh: refreshOrders,
  } = useOrders();
  const {
    all: products,
    ready: pReady,
    error: pError,
    refresh: refreshProducts,
  } = useAllProducts();
  const { users, ready: uReady, error: uError, refresh: refreshUsers } = useUsers();
  const loadError = oError || pError || uError;

  if (!oReady || !pReady || !uReady) {
    return <p className="py-16 text-center text-mute">Memuat data admin...</p>;
  }

  if (loadError) {
    return (
      <div className="animate-fade-up">
        <PageHead title="Dashboard" desc="Ringkasan transaksi, produk, dan pendapatan real-time dari database." />
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <span>{loadError} Data dashboard tidak ditampilkan sampai berhasil dimuat kembali.</span>
          <button
            type="button"
            onClick={() => {
              void refreshOrders();
              void refreshProducts();
              void refreshUsers();
            }}
            className="border border-hot/50 px-3 py-1 text-xs font-semibold"
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  const paidOrders = orders.filter((o) => effectiveStatus(o) === "paid");
  const revenue = paidOrders.reduce((n, o) => n + o.total, 0);
  const days = buildLastNDays(orders, 14);
  const max = Math.max(1, ...days.map((d) => d.revenue));

  const cards: { label: string; value: string; color: string; note?: string }[] = [
    {
      label: "Omzet kotor",
      value: rupiah(revenue),
      color: "text-gold",
      note: "Sudah termasuk ongkir dan penjualan seller.",
    },
    { label: "Pesanan lunas", value: `${paidOrders.length} / ${orders.length}`, color: "text-volt" },
    { label: "Produk terdaftar", value: String(products.length), color: "text-hot" },
    { label: "Pengguna terdaftar", value: String(users.length), color: "text-ink" },
  ];

  return (
    <div className="animate-fade-up">
      <PageHead title="Dashboard" desc="Ringkasan transaksi, produk, dan pendapatan real-time dari database.">
        <Link href="/admin/report" className="chamfer-sm btn-volt-glow rounded-lg bg-volt px-5 py-3 font-semibold text-void">
          Laporan keuangan
        </Link>
      </PageHead>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card-hover rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-mute">{card.label}</p>
            <p className={`mt-2 font-display text-2xl font-bold ${card.color}`}>{card.value}</p>
            {card.note && <p className="mt-2 text-xs text-mute">{card.note}</p>}
          </div>
        ))}
      </section>

      <section className="mt-8 rounded-xl border border-line bg-panel p-6">
        <h3 className="font-display text-lg font-bold">Pendapatan 14 hari terakhir</h3>
        <div className="mt-5 flex h-44 items-end gap-2 border-b border-line pb-2">
          {days.map((d) => (
            <div key={d.key} className="group flex flex-1 flex-col items-center">
              <div
                title={`${d.label}: ${rupiah(d.revenue)}`}
                className="w-full rounded-t bg-hot/80 transition-all duration-500 group-hover:bg-volt"
                style={{ height: `${Math.max(4, (d.revenue / max) * 140)}px` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-mute">
          <span>{days[0]?.label}</span>
          <span>{days[days.length - 1]?.label}</span>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-line bg-panel p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">Transaksi terbaru</h3>
          <Link href="/admin/orders" className="text-sm font-semibold text-volt hover:underline">
            Semua pesanan →
          </Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-line text-mute">
              <tr>
                <th className="py-2.5">Invoice</th>
                <th className="py-2.5">Pembeli</th>
                <th className="py-2.5">Total</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 6).map((o) => (
                <tr key={o.invoice} className="border-b border-line/50">
                  <td className="py-3 font-semibold">{o.invoice}</td>
                  <td className="py-3 text-mute">{o.userName}</td>
                  <td className="py-3 font-semibold text-gold">{rupiah(o.total)}</td>
                  <td className="py-3">
                    <StatusBadge status={effectiveStatus(o)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
