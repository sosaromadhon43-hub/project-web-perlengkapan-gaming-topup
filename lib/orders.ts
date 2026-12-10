"use client";
import { useCallback, useEffect, useState } from "react";
import type { CheckoutFieldErrors } from "./checkout-validation";
import type { TopupFulfillmentStatus } from "./topup";

export class CheckoutError extends Error {
  fields?: CheckoutFieldErrors;

  constructor(message: string, fields?: CheckoutFieldErrors) {
    super(message);
    this.name = "CheckoutError";
    this.fields = fields;
  }
}

export type PaymentMethod = "qris" | "va" | "ewallet" | "card";
export type OrderStatus = "pending" | "paid" | "failed" | "expired";
export type ShipStatus = "diproses" | "dikirim" | "selesai" | "dibatalkan";

export type OrderItem = {
  kind: "topup" | "product";
  name: string;
  detail?: string;
  qty: number;
  price: number;
  productId?: number;
  sellerEmail?: string;
  id?: number;
  shipStatus?: ShipStatus;
  gameId?: string;
  packLabel?: string;
  playerId?: string;
  zoneId?: string;
};

export type TopupOrderInput = {
  kind: "topup";
  gameId: string;
  packLabel: string;
  playerId: string;
  zoneId?: string;
  qty: 1;
};

export type OrderInputItem = (OrderItem & { kind: "product" }) | TopupOrderInput;

export type Order = {
  invoice: string;
  userEmail: string;
  userName: string;
  recipient?: string;
  phone?: string;
  address?: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  method: PaymentMethod;
  channel?: string;
  snapToken?: string;
  snapRedirectUrl?: string;
  gatewayRef?: string;
  vaNumber?: string;
  status: OrderStatus;
  expiresAt?: string;
  createdAt: string;
  paidAt?: string;
  shipStatus?: Record<string, ShipStatus>;
  trackingNumber?: Record<string, string>;
};

type MutationPayload = { ok?: boolean; error?: string };

async function readMutation(res: Response, fallback: string): Promise<MutationPayload> {
  const payload = (await res.json().catch(() => ({}))) as MutationPayload;
  if (!res.ok || payload.ok === false || payload.error) {
    throw new Error(payload.error || fallback);
  }
  window.dispatchEvent(new Event("k7-db-orders"));
  return payload;
}

export type SyncedOrder = Pick<Order, "invoice" | "status" | "channel" | "gatewayRef" | "paidAt">;
export type SyncMidtransResult = {
  status: OrderStatus;
  paid: boolean;
  order?: SyncedOrder;
};

export const methods: { id: PaymentMethod; label: string; note: string }[] = [
  { id: "qris", label: "QRIS", note: "Semua aplikasi QRIS" },
  { id: "va", label: "Virtual Account", note: "BCA, BNI, BRI, Mandiri, Permata" },
  { id: "ewallet", label: "E-Wallet", note: "GoPay, ShopeePay, DANA" },
  { id: "card", label: "Kartu Kredit/Debit", note: "Visa / Mastercard Sandbox" },
];

export const statusLabel: Record<OrderStatus, string> = {
  pending: "Menunggu bayar",
  paid: "Lunas",
  failed: "Gagal",
  expired: "Kedaluwarsa",
};

export const shipLabel: Record<ShipStatus, string> = {
  diproses: "Diproses",
  dikirim: "Dikirim",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export function methodLabel(m: PaymentMethod) {
  return methods.find((x) => x.id === m)?.label ?? m.toUpperCase();
}

export function methodText(o: Order) {
  return o.channel ? `${methodLabel(o.method)} (${o.channel})` : methodLabel(o.method);
}

const MYSQL_DATETIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/;

export function expiresAtTime(o: Order): number | null {
  if (!o.expiresAt) return null;
  const text = o.expiresAt;
  const match = MYSQL_DATETIME.exec(text);
  const date = match ? new Date(`${match[1]}T${match[2]}+07:00`) : new Date(text);
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

export function effectiveStatus(o: Order, now = Date.now()): OrderStatus {
  const expiry = expiresAtTime(o);
  if (o.status === "pending" && expiry !== null && expiry <= now) {
    return "expired";
  }
  return o.status;
}

export function sellerItems(o: Order, sellerEmail: string) {
  return o.items.filter((i) => i.sellerEmail === sellerEmail);
}

export function sellerRevenue(o: Order, sellerEmail: string) {
  return sellerItems(o, sellerEmail).reduce((n, i) => n + i.qty * i.price, 0);
}

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { orders?: Order[]; error?: string };
      if (!res.ok || !Array.isArray(data.orders)) {
        setError(data.error || "Gagal memuat pesanan dari database.");
        return;
      }
      setOrders(data.orders);
      setError("");
    } catch {
      setError("Gagal memuat pesanan dari database.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onUpdate = () => refresh();
    window.addEventListener("k7-db-orders", onUpdate);
    return () => window.removeEventListener("k7-db-orders", onUpdate);
  }, [refresh]);

  return { orders, ready, refresh, error };
}

export async function createOrder(input: {
  items: OrderInputItem[];
  method: PaymentMethod;
  recipient?: string;
  phone?: string;
  address?: string;
}): Promise<Order> {
  const res = await fetch("/api/midtrans/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    order?: Order;
    error?: string;
    fieldErrors?: CheckoutFieldErrors;
  };
  if (!res.ok || !data.order) {
    throw new CheckoutError(
      data.error || "Gagal membuat transaksi Midtrans Sandbox.",
      data.fieldErrors
    );
  }
  window.dispatchEvent(new Event("k7-db-orders"));
  return data.order;
}

export async function updateOrder(invoice: string, patch: { status: OrderStatus }) {
  const res = await fetch(`/api/orders/${encodeURIComponent(invoice)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return readMutation(res, "Gagal memperbarui status pesanan di database.");
}

export async function syncMidtransOrder(invoice: string): Promise<SyncMidtransResult> {
  const res = await fetch(`/api/orders/${encodeURIComponent(invoice)}/sync`, {
    method: "POST",
  });
  const data = await res.json();
  if (!res.ok || data.ok !== true) {
    throw new Error(data.error || "Gagal menyinkronkan status pembayaran.");
  }
  const status = data.status as OrderStatus;
  window.dispatchEvent(new Event("k7-db-orders"));
  return { status, paid: status === "paid", order: data.order };
}

export async function reopenPayment(invoice: string): Promise<Order> {
  const res = await fetch(`/api/midtrans/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reopenInvoice: invoice }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    order?: Order;
    error?: string;
    fieldErrors?: CheckoutFieldErrors;
  };
  if (!res.ok || data.ok !== true || !data.order) {
    throw new CheckoutError(data.error || "Gagal membuat sesi pembayaran baru.", data.fieldErrors);
  }
  window.dispatchEvent(new Event("k7-db-orders"));
  return data.order;
}

export async function setShipStatus(
  invoice: string,
  sellerEmail: string,
  shipStatus: ShipStatus,
  trackingNumber = ""
) {
  const res = await fetch(`/api/orders/${encodeURIComponent(invoice)}/ship`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sellerEmail, shipStatus, trackingNumber }),
  });
  return readMutation(res, "Gagal mengubah status pengiriman di database.");
}

export async function setTopupFulfillment(
  invoice: string,
  itemId: number,
  shipStatus: TopupFulfillmentStatus
) {
  const res = await fetch(`/api/orders/${encodeURIComponent(invoice)}/topup`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemId, shipStatus }),
  });
  return readMutation(res, "Gagal mengubah status pemenuhan top up di database.");
}
