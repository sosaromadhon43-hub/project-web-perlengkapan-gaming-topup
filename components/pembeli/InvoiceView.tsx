"use client";
import BackButton from "@/components/BackButton";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/lib/auth";
import { rupiah } from "@/lib/data";
import { effectiveStatus, methodText, statusLabel, useOrders, type OrderItem } from "@/lib/orders";
import { useSellerProfiles } from "@/lib/profiles";
import { SHIPPING_FLAT, shippingSellerEmails } from "@/lib/shipping";
import { topupFulfillmentLabel } from "@/lib/topup";

const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

function topupStatus(item: OrderItem) {
  const status =
    item.shipStatus === "selesai" || item.shipStatus === "dibatalkan" ? item.shipStatus : "diproses";
  return topupFulfillmentLabel[status];
}

export default function InvoiceView() {
  const inv = useSearchParams().get("inv");
  const { session } = useSession();
  const { orders, ready } = useOrders();
  const { profiles } = useSellerProfiles();
  const [mode, setMode] = useState<"invoice" | "struk">("invoice");

  if (!ready) return null;
  const o = orders.find((x) => x.invoice === inv && x.userEmail === session?.email);
  if (!o) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <BackButton href="/pembeli/pesanan" label="Kembali ke pesanan saya" />
        <p className="text-mute">Invoice tidak ditemukan.</p>
        <Link href="/pembeli/pesanan" className="chamfer-sm mt-5 inline-block bg-line px-6 py-3 font-semibold">
          Lihat pesanan saya
        </Link>
      </main>
    );
  }

  const shippingSellers = shippingSellerEmails(o.items);
  const tab = (on: boolean) =>
    `chamfer-sm px-5 py-2 text-sm font-semibold ${
      on ? "bg-hot text-white" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <BackButton href="/pembeli/pesanan" label="Kembali ke pesanan saya" />
      <style>{mode === "struk" ? "@media print{@page{size:80mm auto;margin:4mm}}" : "@media print{@page{size:A4;margin:14mm}}"}</style>

      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => setMode("invoice")} className={tab(mode === "invoice")}>
            Invoice
          </button>
          <button type="button" onClick={() => setMode("struk")} className={tab(mode === "struk")}>
            Struk
          </button>
        </div>
        <div className="flex gap-2">
          <Link href="/pembeli/pesanan" className="chamfer-sm border border-line bg-panel px-5 py-2 text-sm font-semibold hover:text-volt">
            Pesanan saya
          </Link>
          <button type="button" onClick={() => window.print()} className="chamfer-sm btn-volt-glow bg-volt px-5 py-2 text-sm font-semibold text-void">
            Cetak {mode === "struk" ? "struk" : "invoice"}
          </button>
        </div>
      </div>

      {mode === "invoice" ? (
        <article className="print-area bg-white p-8 text-slate-900 sm:p-10">
          <header className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
            <div>
              <p className="font-display text-2xl font-bold">Kelompok 7 Gaming and TopUp Store</p>
              <p className="mt-1 text-sm text-slate-600">Top Up Game &amp; Perlengkapan Gaming</p>
            </div>
            <div className="text-right">
              <p className="font-display text-xl font-bold">INVOICE</p>
              <p className="text-sm">{o.invoice}</p>
            </div>
          </header>

          <section className="mt-6 grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Ditagihkan kepada</p>
              <p className="mt-1 font-semibold">{o.userName}</p>
              <p>{o.userEmail}</p>
              {o.address && (
                <p className="mt-2 text-slate-600">
                  {o.recipient} ({o.phone})<br />
                  {o.address}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p><span className="text-slate-500">Tanggal:</span> {fmt(o.createdAt)}</p>
              <p><span className="text-slate-500">Metode:</span> {methodText(o)}</p>
              <p><span className="text-slate-500">Status:</span> <strong>{statusLabel[effectiveStatus(o)]}</strong></p>
              {o.paidAt && <p><span className="text-slate-500">Dibayar:</span> {fmt(o.paidAt)}</p>}
            </div>
          </section>

          <table className="mt-8 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                <th className="py-2 font-semibold">Item</th>
                <th className="py-2 text-right font-semibold">Qty</th>
                <th className="py-2 text-right font-semibold">Harga</th>
                <th className="py-2 text-right font-semibold">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, idx) => (
                <tr key={idx} className="border-b border-slate-200">
                  <td className="py-3">
                    {i.name}
                    {i.detail && <span className="block text-xs text-slate-500">{i.detail}</span>}
                    {i.kind === "topup" && (
                      <span className="block text-xs text-slate-500">Status top up: {topupStatus(i)}</span>
                    )}
                  </td>
                  <td className="py-3 text-right">{i.qty}</td>
                  <td className="py-3 text-right">{rupiah(i.price)}</td>
                  <td className="py-3 text-right">{rupiah(i.price * i.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-6 w-full max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{rupiah(o.subtotal)}</dd></div>
            {shippingSellers.map((email) => (
              <div key={email} className="flex justify-between gap-3 text-xs text-slate-600">
                <dt className="min-w-0 break-all">Ongkir · {profiles[email]?.name || email}</dt>
                <dd>{rupiah(SHIPPING_FLAT)}</dd>
              </div>
            ))}
            <div className="flex justify-between"><dt>Ongkir</dt><dd>{rupiah(o.shipping)}</dd></div>
            <div className="flex justify-between border-t border-slate-900 pt-2 text-base font-bold"><dt>Total</dt><dd>{rupiah(o.total)}</dd></div>
          </dl>

          <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-500">
            Dokumen ini dibuat otomatis dari database. Pembayaran diproses Midtrans Sandbox (non-tunai, tanpa uang asli).
          </footer>
        </article>
      ) : (
        <article className="print-area mx-auto w-full max-w-[320px] bg-white p-5 font-mono text-[12px] leading-relaxed text-slate-900">
          <div className="text-center">
            <p className="text-base font-bold">Kelompok 7 Gaming and TopUp Store</p>
            <p>Top Up Game &amp; Gaming Gear</p>
          </div>
          <hr className="my-3 border-dashed border-slate-400" />
          <p>No   : {o.invoice}</p>
          <p>Tgl  : {fmt(o.createdAt)}</p>
          <p>Nama : {o.userName}</p>
          <p>Bayar: {methodText(o)}</p>
          <hr className="my-3 border-dashed border-slate-400" />
          {o.items.map((i, idx) => (
            <div key={idx} className="mb-2">
              <p>{i.name}</p>
              {i.detail && <p className="text-slate-500">{i.detail}</p>}
              {i.kind === "topup" && <p className="text-slate-500">Top up: {topupStatus(i)}</p>}
              <p className="flex justify-between">
                <span>{i.qty} x {rupiah(i.price)}</span>
                <span>{rupiah(i.qty * i.price)}</span>
              </p>
            </div>
          ))}
          <hr className="my-3 border-dashed border-slate-400" />
          <p className="flex justify-between"><span>Subtotal</span><span>{rupiah(o.subtotal)}</span></p>
          {shippingSellers.map((email) => (
            <p key={email} className="flex justify-between gap-2 text-[11px] text-slate-600">
              <span className="min-w-0 break-all">Ongkir {profiles[email]?.name || email}</span>
              <span>{rupiah(SHIPPING_FLAT)}</span>
            </p>
          ))}
          <p className="flex justify-between"><span>Ongkir</span><span>{rupiah(o.shipping)}</span></p>
          <p className="mt-1 flex justify-between text-sm font-bold"><span>TOTAL</span><span>{rupiah(o.total)}</span></p>
          <hr className="my-3 border-dashed border-slate-400" />
          <p className="text-center font-bold">{statusLabel[effectiveStatus(o)].toUpperCase()}</p>
          <p className="mt-2 text-center">Terima kasih sudah berbelanja!</p>
        </article>
      )}
    </main>
  );
}
