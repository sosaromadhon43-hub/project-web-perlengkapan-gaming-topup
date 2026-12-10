"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth";
import { rupiah } from "@/lib/data";
import {
  effectiveStatus,
  sellerItems,
  sellerRevenue,
  setShipStatus,
  shipLabel,
  statusLabel,
  useOrders,
  type ShipStatus,
} from "@/lib/orders";

const NEXT_STATUS: Record<ShipStatus, ShipStatus[]> = {
  diproses: ["dikirim", "dibatalkan"],
  dikirim: ["selesai"],
  selesai: [],
  dibatalkan: [],
};

const tabs = [
  { id: "lunas", label: "Lunas" },
  { id: "menunggu", label: "Belum dibayar" },
  { id: "diproses", label: "Diproses" },
  { id: "dikirim", label: "Dikirim" },
  { id: "selesai", label: "Selesai" },
  { id: "dibatalkan", label: "Dibatalkan" },
];

export default function SellerOrdersPage() {
  const router = useRouter();
  const { session, ready: sessionReady } = useSession();
  const {
    orders,
    ready: ordersReady,
    error: ordersError,
    refresh: refreshOrders,
  } = useOrders();
  const [filter, setFilter] = useState("lunas");
  const [shipError, setShipError] = useState("");
  const [shipSuccess, setShipSuccess] = useState("");
  const [shippingInvoice, setShippingInvoice] = useState("");
  const [trackingByInvoice, setTrackingByInvoice] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!sessionReady) return;
    if (!session || session.role !== "seller") router.replace("/login");
  }, [session, sessionReady, router]);

  const handleShipStatusChange = async (invoice: string, status: ShipStatus) => {
    if (!session) return;
    const trackingNumber = (trackingByInvoice[invoice] ?? "").trim();

    setShipError("");
    setShipSuccess("");
    if (status === "dikirim" && !trackingNumber) {
      setShipError("Nomor resi wajib diisi sebelum status diubah menjadi dikirim.");
      return;
    }
    if (trackingNumber.length > 100) {
      setShipError("Nomor resi maksimal 100 karakter.");
      return;
    }
    if (
      status === "dibatalkan" &&
      !window.confirm(`Yakin ingin membatalkan pengiriman pesanan ${invoice}?`)
    ) {
      return;
    }

    setShippingInvoice(invoice);
    try {
      await setShipStatus(invoice, session.email, status, trackingNumber);
      setShipSuccess(`Status pengiriman ${invoice} berhasil diperbarui.`);
      await refreshOrders();
    } catch (err) {
      setShipError(err instanceof Error ? err.message : "Gagal mengubah status pengiriman.");
    } finally {
      setShippingInvoice("");
    }
  };

  if (!sessionReady || !ordersReady || !session || session.role !== "seller") {
    return <div className="grid min-h-screen place-items-center text-mute">Memuat pesanan...</div>;
  }

  const email = session.email;
  const rows = orders.filter((o) => sellerItems(o, email).length > 0);
  const filtered = rows.filter((o) => {
    const paySt = effectiveStatus(o);
    if (filter === "lunas") return paySt === "paid";
    if (filter === "menunggu") return paySt === "pending";
    if (paySt !== "paid") return false;
    return (o.shipStatus?.[email] ?? "diproses") === filter;
  });

  return (
    <main className="min-h-screen bg-void p-5 text-ink md:p-8">
      <p className="text-sm font-semibold text-hot">SELLER MANAGEMENT</p>
      <h1 className="mt-2 font-display text-3xl font-bold">Pesanan Masuk</h1>
      <p className="mt-2 text-sm text-mute">Kelola status pengiriman untuk pesanan yang sudah lunas di database.</p>

      {shipSuccess && (
        <p role="status" className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {shipSuccess}
        </p>
      )}
      {(shipError || ordersError) && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{shipError || ordersError}</span>
          {ordersError && (
            <button
              type="button"
              onClick={() => void refreshOrders()}
              className="rounded-lg border border-red-400/40 px-3 py-1 text-xs font-semibold"
            >
              Coba lagi
            </button>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              filter === tab.id ? "bg-hot text-white" : "border border-line bg-panel text-mute hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-xl border border-line bg-panel p-10 text-center text-mute">
          Belum ada pesanan pada filter ini.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((o) => {
            const paySt = effectiveStatus(o);
            const currentShip = o.shipStatus?.[email] ?? "diproses";
            const available = paySt === "paid" ? NEXT_STATUS[currentShip] : [];
            const items = sellerItems(o, email);
            const tracking =
              trackingByInvoice[o.invoice] ?? o.trackingNumber?.[email] ?? "";
            return (
              <article key={o.invoice} className="rounded-xl border border-line bg-panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold">{o.invoice}</p>
                    <p className="break-words text-xs text-mute">
                      Penerima: {o.recipient || o.userName} • No. HP: {o.phone || "-"}
                    </p>
                    {o.address && <p className="mt-1 break-words text-xs text-mute">Alamat: {o.address}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-void px-3 py-1 text-xs font-semibold text-gold">
                      Bayar: {statusLabel[paySt]}
                    </span>
                    <select
                      disabled={paySt !== "paid" || available.length === 0 || shippingInvoice === o.invoice}
                      value={currentShip}
                      onChange={(e) => void handleShipStatusChange(o.invoice, e.target.value as ShipStatus)}
                      className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold text-volt disabled:opacity-40"
                      aria-label={`Status pengiriman ${o.invoice}`}
                    >
                      <option value={currentShip} disabled>
                        Kirim: {shipLabel[currentShip]}
                      </option>
                      {available.map((s) => (
                        <option key={s} value={s}>
                          Kirim: {shipLabel[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {paySt !== "paid" && (
                  <p className="mt-2 text-xs text-mute">Menunggu pembayaran</p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="text-xs text-mute" htmlFor={`resi-${o.invoice}`}>
                    No. resi
                  </label>
                  <input
                    id={`resi-${o.invoice}`}
                    type="text"
                    maxLength={100}
                    value={tracking}
                    disabled={paySt !== "paid" || available.length === 0 || shippingInvoice === o.invoice}
                    onChange={(e) =>
                      setTrackingByInvoice((prev) => ({ ...prev, [o.invoice]: e.target.value }))
                    }
                    placeholder="Contoh: RESI1234567890"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-void px-3 py-1.5 text-xs text-ink focus:border-volt focus:outline-none disabled:opacity-40"
                  />
                </div>

                <ul className="mt-3 space-y-1 text-sm">
                  {items.map((it, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span className="min-w-0 break-words">
                        {it.qty}x {it.name}
                      </span>
                      <span className="font-semibold text-gold">{rupiah(it.qty * it.price)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex justify-between border-t border-line/60 pt-3 text-sm font-bold">
                  <span className="text-mute">Pendapatan item toko</span>
                  <span className="text-volt">{rupiah(sellerRevenue(o, email))}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
