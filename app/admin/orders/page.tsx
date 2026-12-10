"use client";
import { Fragment, useMemo, useState } from "react";
import PageHead from "@/components/admin/PageHead";
import TablePagination from "@/components/admin/TablePagination";
import StatusBadge from "@/components/pembeli/StatusBadge";
import { rupiah } from "@/lib/data";
import {
  effectiveStatus,
  methodText,
  setTopupFulfillment,
  shipLabel,
  statusLabel,
  syncMidtransOrder,
  updateOrder,
  useOrders,
  type OrderItem,
  type OrderStatus,
} from "@/lib/orders";
import { useSellerProfiles } from "@/lib/profiles";
import { SHIPPING_FLAT, shippingSellerEmails } from "@/lib/shipping";
import {
  parseTopupDetail,
  TOPUP_FULFILLMENT_STATUSES,
  topupFulfillmentLabel,
  type TopupFulfillmentStatus,
} from "@/lib/topup";

const statuses: OrderStatus[] = ["pending", "paid", "failed", "expired"];

const fmt = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-";

function topupDestination(item: OrderItem) {
  if (item.kind !== "topup" || !item.detail) return "-";
  const parsed = parseTopupDetail(item.detail);
  if (!parsed) return item.detail;
  return parsed.zoneId
    ? `ID pemain: ${parsed.playerId} · Zone: ${parsed.zoneId}`
    : `ID pemain: ${parsed.playerId}`;
}

export default function AdminOrdersPage() {
  const { orders, ready, refresh, error: loadError } = useOrders();
  const { profiles } = useSellerProfiles();
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState("");
  const [busyFulfillment, setBusyFulfillment] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const status = effectiveStatus(o);
      if (filter !== "all" && status !== filter) return false;
      if (!q) return true;
      const haystack = [
        o.invoice,
        o.userName,
        o.userEmail,
        methodText(o),
        statusLabel[status],
        ...o.items.map((i) => i.name),
      ];
      return haystack.some((value) => value.toLowerCase().includes(q));
    });
  }, [orders, filter, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const safePage = Math.min(page, pageCount);
  const shown = filtered.slice((safePage - 1) * 10, safePage * 10);

  async function cancelOrder(invoice: string) {
    if (!window.confirm(`Batalkan pesanan ${invoice} dan transaksi Midtrans-nya?`)) return;

    setBusy(`cancel:${invoice}`);
    setMessage(null);
    try {
      await updateOrder(invoice, { status: "failed" });
      await refresh();
      setMessage({ text: `Pesanan ${invoice} berhasil dibatalkan.`, error: false });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal membatalkan pesanan.",
        error: true,
      });
    } finally {
      setBusy("");
    }
  }

  async function syncOrder(invoice: string) {
    setBusy(`sync:${invoice}`);
    setMessage(null);
    try {
      const result = await syncMidtransOrder(invoice);
      await refresh();
      setMessage({
        text: `Sinkronisasi ${invoice} berhasil: status ${statusLabel[result.status]}.${result.paid ? " Pembayaran lunas tercatat." : ""}`,
        error: false,
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal menyinkronkan status Midtrans.",
        error: true,
      });
    } finally {
      setBusy("");
    }
  }

  async function changeFulfillment(invoice: string, itemId: number, status: TopupFulfillmentStatus) {
    const key = `${invoice}-${itemId}`;
    setBusyFulfillment(key);
    setMessage(null);
    try {
      await setTopupFulfillment(invoice, itemId, status);
      await refresh();
      setMessage({
        text: `Pemenuhan top up ${itemId} diperbarui menjadi ${topupFulfillmentLabel[status]}.`,
        error: false,
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal mengubah status pemenuhan top up.",
        error: true,
      });
    } finally {
      setBusyFulfillment("");
    }
  }

  if (!ready) return <p className="py-16 text-center text-mute">Memuat pesanan...</p>;

  return (
    <div className="animate-fade-up">
      <PageHead title="Pesanan" desc="Pantau transaksi, batalkan yang masih pending, dan sinkronkan status dari Midtrans." />

      <div className="mt-6 flex flex-wrap gap-2">
        {["all", ...statuses].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setFilter(st);
              setPage(1);
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              filter === st ? "bg-hot text-white" : "border border-line bg-panel text-mute hover:text-ink"
            }`}
          >
            {st === "all" ? "Semua" : statusLabel[st as OrderStatus]}
          </button>
        ))}
      </div>

      <label className="mt-4 block max-w-sm text-xs font-semibold text-mute">
        Cari pesanan
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Invoice, pembeli, status, atau item"
          className="mt-1.5 w-full rounded-lg border border-line bg-panel px-3.5 py-2.5 text-sm text-ink placeholder:text-mute focus:border-volt focus:outline-none"
        />
      </label>

      {loadError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hot/40 bg-hot/10 px-4 py-3 text-sm text-hot">
          <span>{loadError}</span>
          <button type="button" onClick={() => void refresh()} className="border border-hot/50 px-3 py-1 text-xs font-semibold">
            Coba lagi
          </button>
        </div>
      )}
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            message.error
              ? "border-hot/40 bg-hot/10 text-hot"
              : "border-volt/40 bg-volt/10 text-volt"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-line text-mute">
            <tr>
              <th className="p-4">Invoice</th>
              <th className="p-4">Pembeli</th>
              <th className="p-4">Metode</th>
              <th className="p-4">Total</th>
              <th className="p-4">Status</th>
              <th className="p-4">Aksi</th>
              <th className="p-4">Detail</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((o) => {
              const st = effectiveStatus(o);
              const isOpen = expanded === o.invoice;
              const shippingSellers = shippingSellerEmails(o.items);
              return (
                <Fragment key={o.invoice}>
                  <tr className="border-b border-line/50">
                    <td className="p-4 font-semibold">{o.invoice}</td>
                    <td className="p-4">
                      <p>{o.userName}</p>
                      <p className="text-xs text-mute">{o.userEmail}</p>
                    </td>
                    <td className="p-4 text-mute">{methodText(o)}</td>
                    <td className="p-4 font-semibold text-gold">{rupiah(o.total)}</td>
                    <td className="p-4">
                      <StatusBadge status={st} />
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        {st === "pending" && (
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() => void cancelOrder(o.invoice)}
                            className="rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 disabled:opacity-50"
                          >
                            {busy === `cancel:${o.invoice}` ? "Membatalkan..." : "Batalkan"}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void syncOrder(o.invoice)}
                          className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold hover:border-volt disabled:opacity-50"
                        >
                          {busy === `sync:${o.invoice}` ? "Menyinkronkan..." : "Sinkronkan dengan Midtrans"}
                        </button>
                      </div>
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => setExpanded(isOpen ? null : o.invoice)}
                        className="rounded-lg border border-line bg-void px-3 py-1.5 text-xs font-semibold hover:border-volt"
                      >
                        {isOpen ? "Tutup" : "Buka"}
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b border-line/50 bg-void/40">
                      <td colSpan={7} className="p-5">
                        <div className="grid gap-4 xl:grid-cols-2">
                          <section className="rounded-lg border border-line bg-panel p-4">
                            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-gold">
                              Ringkasan pembayaran
                            </h3>
                            <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                              <div>
                                <dt className="text-xs text-mute">Invoice</dt>
                                <dd className="font-semibold">{o.invoice}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Status</dt>
                                <dd className="font-semibold">{statusLabel[st]}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Metode</dt>
                                <dd className="font-semibold">{methodText(o)}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Referensi Midtrans</dt>
                                <dd className="break-all font-semibold">{o.gatewayRef || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Nomor VA</dt>
                                <dd className="font-semibold">{o.vaNumber || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Dibuat</dt>
                                <dd className="font-semibold">{fmt(o.createdAt)}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Dibayar</dt>
                                <dd className="font-semibold">{fmt(o.paidAt)}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">Kedaluwarsa</dt>
                                <dd className="font-semibold">{fmt(o.expiresAt)}</dd>
                              </div>
                            </dl>
                            <div className="mt-4 space-y-1 border-t border-line/60 pt-3 text-sm">
                              <div className="flex justify-between gap-3">
                                <span className="text-mute">Subtotal item</span>
                                <span className="font-semibold">{rupiah(o.subtotal)}</span>
                              </div>
                              <div className="flex justify-between gap-3">
                                <span className="text-mute">Ongkir</span>
                                <span className="font-semibold">{rupiah(o.shipping)}</span>
                              </div>
                              <div className="flex justify-between gap-3 text-base font-bold text-gold">
                                <span>Total</span>
                                <span>{rupiah(o.total)}</span>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-lg border border-line bg-panel p-4">
                            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-gold">
                              Tujuan &amp; pengiriman
                            </h3>
                            <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                              <div>
                                <dt className="text-xs text-mute">Penerima</dt>
                                <dd className="font-semibold">{o.recipient || o.userName}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-mute">No. HP</dt>
                                <dd className="font-semibold">{o.phone || "-"}</dd>
                              </div>
                              <div className="sm:col-span-2">
                                <dt className="text-xs text-mute">Alamat pengiriman</dt>
                                <dd className="font-semibold">{o.address || "-"}</dd>
                              </div>
                            </dl>
                            <div className="mt-4 space-y-2 border-t border-line/60 pt-3">
                              {shippingSellers.length === 0 ? (
                                <p className="text-sm text-mute">
                                  Tidak ada pengiriman fisik pada pesanan ini.
                                </p>
                              ) : (
                                shippingSellers.map((email) => {
                                  const status = o.shipStatus?.[email];
                                  return (
                                    <div
                                      key={email}
                                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-semibold">{profiles[email]?.name || email}</p>
                                        <p className="truncate text-xs text-mute">{email}</p>
                                      </div>
                                      <div className="text-right text-xs">
                                        <p>
                                          Status:{" "}
                                          <span className="font-semibold">
                                            {status ? shipLabel[status] : "-"}
                                          </span>
                                        </p>
                                        <p>
                                          Resi:{" "}
                                          <span className="font-semibold">
                                            {o.trackingNumber?.[email] || "-"}
                                          </span>
                                        </p>
                                        <p>
                                          Ongkir:{" "}
                                          <span className="font-semibold">{rupiah(SHIPPING_FLAT)}</span>
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </section>
                        </div>

                        <section className="mt-4 overflow-x-auto rounded-lg border border-line">
                          <table className="w-full min-w-[640px] text-left text-sm">
                            <thead className="border-b border-line text-xs uppercase text-mute">
                              <tr>
                                <th className="p-3">Produk / item</th>
                                <th className="p-3 text-right">Qty</th>
                                <th className="p-3 text-right">Harga satuan</th>
                                <th className="p-3 text-right">Subtotal</th>
                                <th className="p-3">Tujuan / pemenuhan</th>
                              </tr>
                            </thead>
                            <tbody>
                              {o.items.map((item, idx) => (
                                <tr key={item.id ?? idx} className="border-b border-line/50 last:border-0">
                                  <td className="p-3">
                                    <p className="font-semibold">{item.name}</p>
                                    <p className="text-xs text-mute">
                                      {item.kind === "topup" ? "Top up game" : "Perlengkapan gaming"}
                                      {item.productId ? ` · #${item.productId}` : ""}
                                    </p>
                                  </td>
                                  <td className="p-3 text-right">{item.qty}</td>
                                  <td className="p-3 text-right">{rupiah(item.price)}</td>
                                  <td className="p-3 text-right font-semibold text-gold">
                                    {rupiah(item.qty * item.price)}
                                  </td>
                                  <td className="p-3">
                                    {item.kind === "topup" ? (
                                      <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="text-mute">{topupDestination(item)}</span>
                                        <label className="flex items-center gap-2 text-mute">
                                          Pemenuhan
                                          <select
                                            value={item.shipStatus ?? "diproses"}
                                            disabled={
                                              st !== "paid" || busyFulfillment === `${o.invoice}-${item.id}`
                                            }
                                            onChange={(e) =>
                                              void changeFulfillment(
                                                o.invoice,
                                                Number(item.id),
                                                e.target.value as TopupFulfillmentStatus
                                              )
                                            }
                                            className="rounded-lg border border-line bg-panel px-3 py-1.5 font-semibold text-ink disabled:opacity-50"
                                          >
                                            {TOPUP_FULFILLMENT_STATUSES.map((status) => (
                                              <option key={status} value={status}>
                                                {topupFulfillmentLabel[status]}
                                              </option>
                                            ))}
                                          </select>
                                          {busyFulfillment === `${o.invoice}-${item.id}` && (
                                            <span className="text-volt">Menyimpan...</span>
                                          )}
                                        </label>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-mute">
                                        {item.sellerEmail
                                          ? profiles[item.sellerEmail]?.name || item.sellerEmail
                                          : "-"}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot className="border-t border-line bg-void/30 text-sm">
                              <tr>
                                <td className="p-3 font-semibold" colSpan={3}>
                                  Subtotal item
                                </td>
                                <td className="p-3 text-right font-bold text-gold">{rupiah(o.subtotal)}</td>
                                <td className="p-3 text-xs text-mute">{o.items.length} item</td>
                              </tr>
                            </tfoot>
                          </table>
                        </section>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-mute">
                  Tidak ada pesanan yang cocok dengan filter atau pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={safePage}
        pageCount={pageCount}
        total={filtered.length}
        onChange={setPage}
      />
    </div>
  );
}
