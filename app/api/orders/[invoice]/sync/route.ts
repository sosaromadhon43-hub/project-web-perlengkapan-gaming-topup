import { NextResponse } from "next/server";
import type { TransactionStatus } from "midtrans-client";
import { parseDbDateTime, query, toDbDateTime, withTransaction } from "@/lib/db";
import { createCoreClient, parseMidtransExpiry } from "@/lib/midtrans";
import { applyPaymentTransition } from "@/lib/order-payment";
import { requireRole } from "@/lib/server-auth";
import type { OrderStatus } from "@/lib/orders";

type SyncOrderRow = {
  status: string;
  user_email: string;
  channel: string | null;
  gateway_ref: string | null;
  paid_at: unknown;
};

function gatewayPayload(err: unknown): TransactionStatus | null {
  if (!err || typeof err !== "object") return null;
  const apiResponse = (err as { ApiResponse?: unknown }).ApiResponse;
  if (!apiResponse || typeof apiResponse !== "object") return null;
  return apiResponse as TransactionStatus;
}

function isGatewayNotReadyError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const candidate = err as {
    httpStatusCode?: unknown;
    ApiResponse?: { status_code?: unknown; status_message?: unknown };
    message?: unknown;
  };
  const httpStatus = Number(candidate.httpStatusCode);
  const apiStatus = Number(candidate.ApiResponse?.status_code);
  if (httpStatus === 404 || apiStatus === 404) return true;
  const message = String(candidate.ApiResponse?.status_message ?? candidate.message ?? "").toLowerCase();
  return /transaction not found|transaksi tidak ditemukan|belum tersedia|not ready/.test(message);
}

function resolveOrderStatus(transactionStatus: string, fraudStatus: string): OrderStatus {
  if (["settlement", "capture", "success"].includes(transactionStatus)) {
    return fraudStatus === "challenge" ? "pending" : "paid";
  }
  if (transactionStatus === "expire" || transactionStatus === "expired") return "expired";
  if (["deny", "cancel", "failed"].includes(transactionStatus)) return "failed";
  return "pending";
}

function syncResponse(invoice: string, row: SyncOrderRow) {
  const status = String(row.status) as OrderStatus;
  return NextResponse.json({
    ok: true,
    status,
    paid: status === "paid",
    order: {
      invoice,
      status,
      channel: row.channel ? String(row.channel) : undefined,
      gatewayRef: row.gateway_ref ? String(row.gateway_ref) : undefined,
      paidAt: parseDbDateTime(row.paid_at),
    },
  });
}

export async function POST(_req: Request, context: { params: Promise<{ invoice: string }> }) {
  try {
    const guard = await requireRole("buyer", "seller", "admin");
    if (guard.error) return guard.error;
    const user = guard.user;

    const { invoice } = await context.params;
    if (!invoice || invoice.length > 50) {
      return NextResponse.json({ ok: false, error: "Invoice tidak valid." }, { status: 400 });
    }

    const existing = await query<SyncOrderRow[]>(
      "SELECT status, user_email, channel, gateway_ref, paid_at FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!existing.length) {
      return NextResponse.json({ ok: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (user.role === "buyer" && existing[0].user_email !== user.email) {
      return NextResponse.json({ ok: false, error: "Akses tidak diizinkan." }, { status: 403 });
    }
    if (user.role === "seller") {
      const items = await query<Array<{ id: number }>>(
        "SELECT id FROM order_items WHERE invoice = ? AND seller_email = ? LIMIT 1",
        [invoice, user.email]
      );
      if (!items.length) {
        return NextResponse.json({ ok: false, error: "Akses tidak diizinkan." }, { status: 403 });
      }
    }

    const core = createCoreClient();
    let tx: TransactionStatus;
    try {
      tx = await core.transaction.status(invoice);
    } catch (err) {
      const payload = gatewayPayload(err);
      if (payload && String(payload.transaction_status ?? "")) {
        tx = payload;
      } else if (!isGatewayNotReadyError(err)) {
        throw err;
      } else {
        return syncResponse(invoice, existing[0]);
      }
    }

    const transactionStatus = String(tx?.transaction_status ?? "");
    const fraudStatus = String(tx?.fraud_status ?? "");
    const status = resolveOrderStatus(transactionStatus, fraudStatus);
    const vaNumber = tx?.va_numbers?.[0]?.va_number ?? tx?.permata_va_number ?? null;
    const expiryTime = parseMidtransExpiry(tx?.expiry_time);
    const paidTime = status === "paid" ? toDbDateTime(new Date()) : null;

    await withTransaction(async (conn) => {
      await applyPaymentTransition(conn, invoice, {
        status,
        paymentType: tx?.payment_type ?? null,
        gatewayRef: tx?.transaction_id ?? null,
        vaNumber,
        expiryTime,
        paidTime,
      });
    });

    const rows = await query<SyncOrderRow[]>(
      "SELECT status, user_email, channel, gateway_ref, paid_at FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!rows.length) {
      return NextResponse.json({ ok: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    return syncResponse(invoice, rows[0]);
  } catch (err) {
    console.error("POST /api/orders/[invoice]/sync error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyinkronkan status pembayaran." },
      { status: 500 }
    );
  }
}
