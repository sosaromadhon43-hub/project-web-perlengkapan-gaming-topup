"use client";
import BackButton from "@/components/BackButton";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import SuccessCheck from "@/components/pembeli/SuccessCheck";
import { useSession } from "@/lib/auth";
import { clearCart } from "@/lib/cart";
import { rupiah } from "@/lib/data";
import { useSellerProfiles } from "@/lib/profiles";
import { SHIPPING_FLAT, shippingSellerEmails } from "@/lib/shipping";
import {
  expiresAtTime,
  methodLabel,
  reopenPayment,
  syncMidtransOrder,
  useOrders,
  type OrderStatus,
} from "@/lib/orders";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function PembayaranView() {
  const inv = useSearchParams().get("inv");
  const router = useRouter();
  const { session } = useSession();
  const { orders, ready, refresh } = useOrders();
  const { profiles } = useSellerProfiles();

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeError, setNoticeError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState<{ invoice: string; time: number | null }>({
    invoice: "",
    time: null,
  });
  const pollingRef = useRef(false);
  const clearedCartRef = useRef("");

  const showNotice = useCallback((message: string, isError = false) => {
    setNotice(message);
    setNoticeError(isError);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const order = orders.find((o) => o.invoice === inv && o.userEmail === session?.email);
  const shippingSellers = order ? shippingSellerEmails(order.items) : [];
  const invoice = order?.invoice;
  const currentStatus = order?.status;

  useEffect(() => {
    if (order && deadline.invoice !== order.invoice) {
      setDeadline({ invoice: order.invoice, time: expiresAtTime(order) });
    }
  }, [order, deadline.invoice]);

  useEffect(() => {
    if (order?.status === "paid" && clearedCartRef.current !== order.invoice) {
      clearCart();
      clearedCartRef.current = order.invoice;
    }
  }, [order?.status, order?.invoice]);

  const checkStatus = useCallback(
    async (silent = false): Promise<OrderStatus | null> => {
      if (!invoice) return null;
      if (!silent) setBusy(true);

      const reportError = (err: unknown) => {
        if (!silent) {
          showNotice(
            err instanceof Error ? err.message : "Gagal menyinkronkan status pembayaran.",
            true
          );
        } else {
          console.warn("Sinkron status pembayaran otomatis gagal:", err);
        }
      };

      try {
        let result: Awaited<ReturnType<typeof syncMidtransOrder>>;
        try {
          result = await syncMidtransOrder(invoice);
        } catch (err) {
          reportError(err);
          return null;
        }

        await refresh();
        if (!silent) {
          if (result.paid) {
            showNotice("Pembayaran lunas. Status berhasil disinkronkan.");
          } else if (result.status === "pending") {
            showNotice("Status Midtrans: menunggu pembayaran.");
          } else if (result.status === "failed") {
            showNotice("Status Midtrans: pembayaran gagal.", true);
          } else if (result.status === "expired") {
            showNotice("Status Midtrans: waktu pembayaran habis.", true);
          }
        }
        return result.status;
      } catch (err) {
        reportError(err);
        return null;
      } finally {
        if (!silent) setBusy(false);
      }
    },
    [invoice, refresh, showNotice]
  );

  useEffect(() => {
    if (!invoice || currentStatus !== "pending") return;
    let active = true;
    const poll = async () => {
      if (pollingRef.current || document.visibilityState !== "visible") return;
      pollingRef.current = true;
      try {
        await checkStatus(true);
      } catch (err) {
        console.warn("Polling status pembayaran gagal:", err);
      } finally {
        pollingRef.current = false;
      }
    };
    const timer = setInterval(() => void poll(), 8000);
    const onVisible = () => {
      if (active && document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [invoice, currentStatus, checkStatus]);

  if (!ready) {
    return <p className="px-5 py-20 text-center text-mute">Memuat data transaksi...</p>;
  }

  if (!order) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <BackButton href="/pembeli/pesanan" label="Kembali ke pesanan saya" />
        <p className="text-mute">Pesanan tidak ditemukan.</p>
        <Link href="/pembeli/pesanan" className="chamfer-sm mt-5 inline-block bg-line px-6 py-3 font-semibold">
          Lihat pesanan saya
        </Link>
      </main>
    );
  }

  const status = order.status;
  const remaining = (deadline.time ?? Infinity) - now;

  function openMidtransSnap() {
    if (!order?.snapToken) {
      showNotice("Token Midtrans tidak tersedia. Silakan buat pembayaran ulang.", true);
      return;
    }
    if (!window.snap) {
      if (order.snapRedirectUrl) {
        window.open(order.snapRedirectUrl, "_blank", "noopener,noreferrer");
        return;
      }
      showNotice("Script Midtrans Snap belum termuat. Muat ulang halaman lalu coba lagi.", true);
      return;
    }

    showNotice("");
    window.snap.pay(order.snapToken, {
      onSuccess: async () => {
        const status = await checkStatus();
        if (status === "paid") {
          router.push(`/pembeli/invoice?inv=${order.invoice}`);
        } else if (status) {
          showNotice("Midtrans belum mengonfirmasi status lunas. Cek status beberapa saat lagi.", true);
        }
      },
      onPending: async () => {
        const status = await checkStatus();
        if (status === "pending") {
          showNotice("Menunggu penyelesaian pembayaran non-tunai di Midtrans Sandbox.");
        }
      },
      onError: async () => {
        const status = await checkStatus();
        if (status !== "paid") {
          showNotice("Pembayaran gagal diproses oleh Midtrans Sandbox.", true);
        }
      },
      onClose: async () => {
        await checkStatus(true);
      },
    });
  }

  async function handleReopen() {
    if (!order) return;
    setBusy(true);
    showNotice("");
    try {
      const nextOrder = await reopenPayment(order.invoice);
      await refresh();
      router.replace(`/pembeli/pembayaran?inv=${nextOrder.invoice}`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Gagal membuat sesi pembayaran baru.", true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg animate-fade-up px-5 py-12">
      <BackButton href="/pembeli/pesanan" label="Kembali ke pesanan saya" />
      <div className="chamfer bg-gradient-to-br from-volt via-line to-hot p-px">
        <div className="chamfer relative bg-panel p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-xl font-bold">Pembayaran Non-Tunai</h1>
            <span className="bg-gold px-2.5 py-1 text-xs font-bold text-void">MIDTRANS SANDBOX</span>
          </div>
          <p className="mt-1 text-sm text-mute">
            {order.invoice} • Preferensi: {methodLabel(order.method)}
          </p>

          <div className="mt-5 flex items-end justify-between gap-3 border-b border-line pb-5">
            <div>
              <p className="text-xs text-mute">Total tagihan</p>
              <p className="font-display text-3xl font-bold text-gold">{rupiah(order.total)}</p>
            </div>
            {status === "pending" && Number.isFinite(remaining) && (
              <div className="text-right">
                <p className="text-xs text-mute">Batas waktu</p>
                <p
                  className={`font-display text-xl font-bold tabular-nums ${
                    remaining < 60_000 ? "text-hot" : "text-volt"
                  }`}
                >
                  {formatCountdown(remaining)}
                </p>
              </div>
            )}
          </div>

          <ul className="mt-4 space-y-1.5 text-sm">
            {order.items.map((item, idx) => (
              <li key={idx} className="flex justify-between gap-3 text-mute">
                <span>
                  {item.qty}x {item.name}
                </span>
                <span className="text-ink">{rupiah(item.qty * item.price)}</span>
              </li>
            ))}
            {shippingSellers.map((email) => (
              <li key={email} className="flex justify-between gap-3 text-xs text-mute">
                <span className="min-w-0 break-all">Ongkir · {profiles[email]?.name || email}</span>
                <span className="text-ink">{rupiah(SHIPPING_FLAT)}</span>
              </li>
            ))}
            {order.shipping > 0 && (
              <li className="flex justify-between gap-3 text-mute">
                <span>Ongkos kirim ({shippingSellers.length} toko)</span>
                <span className="text-ink">{rupiah(order.shipping)}</span>
              </li>
            )}
          </ul>

          {notice && (
            <p
              role={noticeError ? "alert" : "status"}
              className={`mt-5 rounded-lg border p-3 text-sm ${
                noticeError ? "border-hot/40 bg-hot/10 text-hot" : "border-volt/40 bg-volt/10 text-volt"
              }`}
            >
              {notice}
            </p>
          )}

          {status === "paid" && (
            <div role="status" className="mt-6 border-t border-line pt-6 text-center">
              <SuccessCheck />
              <p className="mt-4 font-display text-xl font-bold text-volt">Pembayaran Lunas</p>
              <p className="mt-1 text-sm text-mute">
                Transaksi sandbox telah terverifikasi di database.
              </p>
              <Link
                href={`/pembeli/invoice?inv=${order.invoice}`}
                className="chamfer-sm btn-volt-glow mt-5 inline-block bg-volt px-6 py-3 font-semibold text-void"
              >
                Lihat Invoice &amp; Struk
              </Link>
            </div>
          )}

          {(status === "failed" || status === "expired") && (
            <div role="alert" className="mt-6 border-t border-line pt-6 text-center animate-pop-in">
              <p className="font-display text-xl font-bold text-hot">
                {status === "expired" ? "Waktu Pembayaran Habis" : "Pembayaran Gagal"}
              </p>
              <p className="mt-1 text-sm text-mute">
                Buat sesi Midtrans Snap baru untuk melanjutkan transaksi ini.
              </p>
              <button
                type="button"
                onClick={handleReopen}
                disabled={busy}
                className="chamfer-sm btn-glow mt-5 bg-hot px-6 py-3 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Membuat sesi baru..." : "Buat Pembayaran Ulang"}
              </button>
            </div>
          )}

          {status === "pending" && (
            <div className="mt-6 border-t border-line pt-6">
              <div className="rounded-lg border border-line bg-void/70 p-4 text-xs leading-relaxed text-mute">
                <p className="font-semibold text-ink">Panduan Uji Midtrans Sandbox (Non-Tunai):</p>
                <p className="mt-1">
                  Klik tombol di bawah untuk membuka jendela Midtrans Snap Sandbox (QRIS, Virtual Account, E-Wallet, atau Kartu Kredit uji). Seluruh transaksi menggunakan simulasi sandbox tanpa uang asli.
                </p>
              </div>

              <div className="mt-5 grid gap-3">
                <button
                  type="button"
                  onClick={openMidtransSnap}
                  disabled={busy}
                  className="chamfer-sm btn-glow w-full bg-hot py-3.5 font-semibold text-white disabled:opacity-50"
                >
                  Bayar via Midtrans Snap ({methodLabel(order.method)})
                </button>

                <button
                  type="button"
                  onClick={() => void checkStatus()}
                  disabled={busy}
                  className="chamfer-sm w-full border border-volt/50 bg-void py-2.5 text-sm font-semibold text-volt hover:bg-volt/10 disabled:opacity-50"
                >
                  {busy ? "Memeriksa ke Midtrans..." : "↻ Cek & Sinkronkan Status Pembayaran"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-mute">
        Terhubung ke Midtrans Sandbox &amp; Database MySQL • Non-tunai, bukan uang sungguhan.
      </p>
    </main>
  );
}
