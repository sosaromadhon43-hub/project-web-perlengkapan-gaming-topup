"use client";
import { useMemo, useState } from "react";
import PageHead from "@/components/admin/PageHead";
import { rupiah } from "@/lib/data";
import { effectiveStatus, methods, useOrders } from "@/lib/orders";
import { useSellerProfiles } from "@/lib/profiles";
import {
  buildReportByRange,
  formatReportDateInput,
  formatWibDateTime,
  reportDateRange,
  shiftDateInput,
  startOfMonthInput,
  toDateInputValue,
} from "@/lib/report";

export default function AdminReportPage() {
  const {
    orders,
    ready,
    error: ordersError,
    refresh: refreshOrders,
  } = useOrders();
  const {
    profiles,
    error: profilesError,
    refresh: refreshProfiles,
  } = useSellerProfiles();

  const todayStr = useMemo(() => toDateInputValue(new Date()), []);
  const defaultFromStr = useMemo(() => shiftDateInput(todayStr, -13), [todayStr]);

  const [fromDate, setFromDate] = useState(defaultFromStr);
  const [toDate, setToDate] = useState(todayStr);
  const [activePreset, setActivePreset] = useState("14d");

  const presets = [
    { id: "today", label: "Hari Ini", onClick: () => applyPreset("today", undefined, "today") },
    { id: "7d", label: "7 Hari", onClick: () => applyPreset("7d", 7) },
    { id: "14d", label: "14 Hari", onClick: () => applyPreset("14d", 14) },
    { id: "30d", label: "30 Hari", onClick: () => applyPreset("30d", 30) },
    { id: "month", label: "Bulan Ini", onClick: () => applyPreset("month", undefined, "thisMonth") },
    { id: "12m", label: "12 Bulan", onClick: () => applyPreset("12m", undefined, "12m") },
  ];
  const presetLabel = presets.find((p) => p.id === activePreset)?.label ?? "Kustom";
  const loadError = ordersError || profilesError;

  function applyPreset(id: string, days?: number, mode?: "today" | "thisMonth" | "12m") {
    const end = toDateInputValue(new Date());
    let start = end;

    if (mode === "thisMonth") {
      start = startOfMonthInput(end);
    } else if (mode === "12m") {
      start = startOfMonthInput(end, 11);
    } else if (days) {
      start = shiftDateInput(end, -(days - 1));
    }

    setFromDate(start);
    setToDate(end);
    setActivePreset(id);
  }

  if (!ready) {
    return <p className="py-16 text-center text-mute">Memuat laporan keuangan...</p>;
  }

  if (loadError) {
    return (
      <div className="animate-fade-up">
        <PageHead title="Laporan Keuangan" desc="Filter pemasukan berdasarkan rentang tanggal transaksi lunas (Midtrans Sandbox)." />
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <span>{loadError} Laporan tidak ditampilkan sampai data berhasil dimuat kembali.</span>
          <button
            type="button"
            onClick={() => {
              void refreshOrders();
              void refreshProfiles();
            }}
            className="border border-hot/50 px-3 py-1 text-xs font-semibold"
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  const buckets = buildReportByRange(orders, fromDate, toDate);
  const totalRevenue = buckets.reduce((n, b) => n + b.revenue, 0);
  const totalCount = buckets.reduce((n, b) => n + b.count, 0);
  const maxRev = Math.max(1, ...buckets.map((b) => b.revenue));

  const range = reportDateRange(fromDate, toDate);
  const paid = range
    ? orders.filter((o) => {
        const t = new Date(o.paidAt ?? o.createdAt).getTime();
        return effectiveStatus(o) === "paid" && t >= range.start.getTime() && t < range.end.getTime();
      })
    : [];

  const bySource = new Map<string, number>();
  let shippingTotal = 0;
  for (const o of paid) {
    shippingTotal += o.shipping;
    for (const i of o.items) {
      const key = i.sellerEmail ? profiles[i.sellerEmail]?.name || i.sellerEmail : "Top up game";
      bySource.set(key, (bySource.get(key) ?? 0) + i.qty * i.price);
    }
  }
  const sources = [...bySource.entries()].sort((a, b) => b[1] - a[1]);
  const printedAt = formatWibDateTime(new Date());

  return (
    <div className="animate-fade-up">
      <PageHead
        title="Laporan Keuangan"
        desc="Filter pemasukan berdasarkan rentang tanggal transaksi lunas (Midtrans Sandbox)."
      >
        <button
          type="button"
          onClick={() => window.print()}
          className="chamfer-sm btn-volt-glow rounded-lg bg-volt px-5 py-3 font-semibold text-void"
        >
          Unduh PDF / Cetak
        </button>
      </PageHead>

      <section className="no-print mt-6 rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={p.onClick}
              aria-pressed={activePreset === p.id}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                activePreset === p.id
                  ? "bg-hot text-white"
                  : "border border-line bg-void text-mute hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 md:max-w-lg">
          <label className="block text-xs font-semibold text-mute">
            Dari Tanggal
            <input
              type="date"
              value={fromDate}
              max={toDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setActivePreset("custom");
              }}
              className="mt-1.5 w-full rounded-lg border border-line bg-void px-3.5 py-2.5 text-sm text-ink focus:border-volt focus:outline-none"
            />
          </label>

          <label className="block text-xs font-semibold text-mute">
            Sampai Tanggal
            <input
              type="date"
              value={toDate}
              min={fromDate}
              max={todayStr}
              onChange={(e) => {
                setToDate(e.target.value);
                setActivePreset("custom");
              }}
              className="mt-1.5 w-full rounded-lg border border-line bg-void px-3.5 py-2.5 text-sm text-ink focus:border-volt focus:outline-none"
            />
          </label>
        </div>
      </section>

      <article className="print-area mt-6 rounded-xl bg-white p-6 text-slate-900 sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
          <div>
            <p className="font-display text-2xl font-bold">Kelompok 7 Gaming and TopUp Store</p>
            <p className="text-sm text-slate-600">Laporan Keuangan Periode {presetLabel}</p>
          </div>
          <div className="text-right text-sm text-slate-600">
            <p className="font-semibold text-slate-900">
              Rentang: {formatReportDateInput(fromDate)} s/d {formatReportDateInput(toDate)}
            </p>
            <p>Dicetak: {printedAt}</p>
          </div>
        </header>

        <section className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
          <div className="border border-slate-300 p-4">
            <p className="text-xs uppercase text-slate-500">Total pemasukan</p>
            <p className="mt-1 text-xl font-bold">{rupiah(totalRevenue)}</p>
          </div>
          <div className="border border-slate-300 p-4">
            <p className="text-xs uppercase text-slate-500">Transaksi lunas</p>
            <p className="mt-1 text-xl font-bold">{totalCount}</p>
          </div>
          <div className="border border-slate-300 p-4">
            <p className="text-xs uppercase text-slate-500">Rata-rata / transaksi</p>
            <p className="mt-1 text-xl font-bold">
              {rupiah(totalCount ? Math.round(totalRevenue / totalCount) : 0)}
            </p>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="font-bold">Grafik &amp; Rincian Pemasukan</h3>
          <div className="mt-4 flex h-36 items-end gap-1.5 border-b border-slate-300">
            {buckets.map((b) => (
              <div
                key={b.key}
                title={`${b.label}: ${rupiah(b.revenue)}`}
                aria-label={`${b.label}: ${rupiah(b.revenue)}`}
                className="flex-1 bg-slate-800 transition-all duration-500"
                style={{ height: `${Math.max(2, (b.revenue / maxRev) * 100)}%` }}
              />
            ))}
          </div>

          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                <th className="py-2">Tanggal / Bulan</th>
                <th className="py-2 text-right">Transaksi</th>
                <th className="py-2 text-right">Pemasukan</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b) => (
                <tr key={b.key} className="border-b border-slate-200">
                  <td className="py-2">{b.label}</td>
                  <td className="py-2 text-right">{b.count}</td>
                  <td className="py-2 text-right">{rupiah(b.revenue)}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-3">Total</td>
                <td className="py-3 text-right">{totalCount}</td>
                <td className="py-3 text-right">{rupiah(totalRevenue)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mt-8 grid gap-8 sm:grid-cols-2">
          <div>
            <h3 className="font-bold">Penjualan per Toko</h3>
            <table className="mt-3 w-full text-left text-sm">
              <tbody>
                {sources.length === 0 && (
                  <tr>
                    <td className="py-2 text-slate-500">Belum ada transaksi lunas pada rentang ini.</td>
                  </tr>
                )}
                {sources.map(([name, v]) => (
                  <tr key={name} className="border-b border-slate-200">
                    <td className="py-2">{name}</td>
                    <td className="py-2 text-right">{rupiah(v)}</td>
                  </tr>
                ))}
                {shippingTotal > 0 && (
                  <tr className="border-b border-slate-200">
                    <td className="py-2 text-slate-600">Ongkir</td>
                    <td className="py-2 text-right">{rupiah(shippingTotal)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-bold">Per Metode Pembayaran</h3>
            <table className="mt-3 w-full text-left text-sm">
              <tbody>
                {methods.map((m) => {
                  const list = paid.filter((o) => o.method === m.id);
                  return (
                    <tr key={m.id} className="border-b border-slate-200">
                      <td className="py-2">
                        {m.label} ({list.length})
                      </td>
                      <td className="py-2 text-right">
                        {rupiah(list.reduce((n, o) => n + o.total, 0))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </article>
    </div>
  );
}
