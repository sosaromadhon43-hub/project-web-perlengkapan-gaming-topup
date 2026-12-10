"use client";
import { useState } from "react";
import BackButton from "@/components/BackButton";
import Link from "next/link";
import StatusBadge from "@/components/pembeli/StatusBadge";
import { useSession } from "@/lib/auth";
import { rupiah } from "@/lib/data";
import { effectiveStatus, methodText, shipLabel, updateOrder, useOrders } from "@/lib/orders";
import { useSellerProfiles } from "@/lib/profiles";
import { topupFulfillmentLabel } from "@/lib/topup";

export default function PesananPage() {
  const { session } = useSession();
  const { orders, ready, refresh } = useOrders();
  const { profiles } = useSellerProfiles();
  const [cancellingInv, setCancellingInv] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  if (!ready) return null;
  const mine = orders.filter((o) => o.userEmail === session?.email);

  const handleCancel = async (invoice: string) => {
    if (!window.confirm(`Yakin ingin membatalkan pesanan ${invoice}?`)) return;

    setNotice(null);
    setCancellingInv(invoice);
    try {
      await updateOrder(invoice, { status: "failed" });
      await refresh();
      setNotice({ text: `Pesanan ${invoice} berhasil dibatalkan.`, error: false });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Gagal membatalkan pesanan.",
        error: true,
      });
    } finally {
      setCancellingInv(null);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <BackButton href="/pembeli" label="Kembali ke beranda" />
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Pesanan saya</h1>
      <p className="mt-1 text-sm text-mute">Riwayat top up game dan pembelian perlengkapan gaming dari database.</p>

      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            notice.error ? "border-hot/40 bg-hot/10 text-hot" : "border-volt/40 bg-volt/10 text-volt"
          }`}
        >
          {notice.text}
        </p>
      )}

      {mine.length === 0 ? (
        <div className="mt-10 border border-dashed border-line bg-panel p-12 text-center">
          <p className="text-mute">Belum ada pesanan.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/pembeli/topup" className="chamfer-sm btn-glow bg-hot px-5 py-3 text-sm font-semibold text-white">
              Top up game
            </Link>
            <Link href="/pembeli/produk" className="chamfer-sm border border-line bg-void px-5 py-3 text-sm font-semibold hover:border-volt">
              Belanja gear
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {mine.map((o) => {
            const st = effectiveStatus(o);
            const sellerEmails = Array.from(
              new Set(
                o.items
                  .filter((item) => item.kind === "product" && item.sellerEmail)
                  .map((item) => String(item.sellerEmail))
              )
            );
            return (
              <article key={o.invoice} className="card-hover border border-line bg-panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <p className="font-display text-base font-bold">{o.invoice}</p>
                    <p className="text-xs text-mute">
                      {new Date(o.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} • {methodText(o)}
                    </p>
                  </div>
                  <StatusBadge status={st} />
                </div>

                {st === "paid" && sellerEmails.length > 0 && (
                  <div className="mt-3 space-y-1 border-b border-line/60 pb-3">
                    {sellerEmails.map((sellerEmail) => {
                      const shipStatus = o.shipStatus?.[sellerEmail] ?? "diproses";
                      const resi = o.trackingNumber?.[sellerEmail];
                      return (
                        <p key={sellerEmail} className="break-words text-xs text-mute">
                          Pengiriman · {profiles[sellerEmail]?.name || sellerEmail}: {shipLabel[shipStatus]}
                          {resi ? ` • No. resi: ${resi}` : ""}
                        </p>
                      );
                    })}
                  </div>
                )}

                <ul className="mt-3 space-y-1 text-sm">
                  {o.items.map((item, idx) => {
                    const fulfillment =
                      item.shipStatus === "selesai" || item.shipStatus === "dibatalkan"
                        ? item.shipStatus
                        : "diproses";
                    return (
                      <li key={item.id ?? idx} className="flex justify-between gap-2">
                        <span>
                          {item.qty}x {item.name}
                          {item.detail && <span className="ml-2 text-xs text-mute">({item.detail})</span>}
                          {item.kind === "topup" && st === "paid" && (
                            <span className="ml-2 border border-volt/30 bg-volt/10 px-2 py-0.5 text-xs font-semibold text-volt">
                              Top up: {topupFulfillmentLabel[fulfillment]}
                            </span>
                          )}
                        </span>
                        <span className="font-semibold">{rupiah(item.qty * item.price)}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3">
                  <p className="font-display text-lg font-bold text-gold">{rupiah(o.total)}</p>
                  <div className="flex gap-2">
                    {st === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCancel(o.invoice)}
                          disabled={cancellingInv === o.invoice}
                          className="chamfer-sm border border-red-500/40 bg-void px-4 py-2 text-xs font-semibold text-red-400 hover:border-red-400 disabled:opacity-50"
                        >
                          {cancellingInv === o.invoice ? "Membatalkan..." : "Batalkan"}
                        </button>
                        <Link
                          href={`/pembeli/pembayaran?inv=${o.invoice}`}
                          className="chamfer-sm btn-glow bg-hot px-4 py-2 text-xs font-semibold text-white"
                        >
                          Bayar via Midtrans
                        </Link>
                      </>
                    )}
                    <Link
                      href={`/pembeli/invoice?inv=${o.invoice}`}
                      className="chamfer-sm border border-line bg-void px-4 py-2 text-xs font-semibold hover:border-volt hover:text-volt"
                    >
                      Invoice / Struk
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}