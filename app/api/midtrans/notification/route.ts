import crypto from "crypto";
import { NextResponse } from "next/server";
import { query, toDbDateTime, withTransaction } from "@/lib/db";
import { parseMidtransExpiry } from "@/lib/midtrans";
import { applyPaymentTransition } from "@/lib/order-payment";

type NotificationBody = {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
  payment_type?: unknown;
  transaction_id?: unknown;
  expiry_time?: unknown;
  va_numbers?: unknown;
  permata_va_number?: unknown;
};

function safeEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function numericAmount(value: unknown): number {
  const text = String(value ?? "");
  const amount = Number(text);
  return Number.isFinite(amount) ? Math.round(amount) : NaN;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as NotificationBody;
    const serverKey = process.env.MIDTRANS_SERVER_KEY || "";
    if (!serverKey || typeof body.signature_key !== "string") {
      return NextResponse.json({ error: "Signature tidak valid" }, { status: 403 });
    }

    const signaturePayload = `${String(body.order_id ?? "")}${String(body.status_code ?? "")}${String(
      body.gross_amount ?? ""
    )}${serverKey}`;
    const expectedSig = crypto.createHash("sha512").update(signaturePayload).digest("hex");
    if (!safeEqual(expectedSig, body.signature_key)) {
      return NextResponse.json({ error: "Signature tidak valid" }, { status: 403 });
    }

    const invoice = String(body.order_id ?? "").slice(0, 50);
    if (!invoice) return NextResponse.json({ error: "Invoice tidak valid" }, { status: 400 });

    const orders = await query<Array<{ total: number; status: string }>>(
      "SELECT total, status FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!orders.length) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    if (numericAmount(body.gross_amount) !== Number(orders[0].total)) {
      return NextResponse.json({ error: "Nominal tidak sesuai" }, { status: 400 });
    }

    const transactionStatus = String(body.transaction_status ?? "");
    const fraudStatus = String(body.fraud_status ?? "");
    let status: "pending" | "paid" | "failed" | "expired" = "pending";
    if (["settlement", "capture", "success"].includes(transactionStatus)) {
      status = fraudStatus === "challenge" ? "pending" : "paid";
    } else if (transactionStatus === "expire" || transactionStatus === "expired") {
      status = "expired";
    } else if (["deny", "cancel", "failed"].includes(transactionStatus)) {
      status = "failed";
    }

    const vaList = Array.isArray(body.va_numbers) ? body.va_numbers : [];
    const firstVa = vaList[0] as { va_number?: unknown } | undefined;
    const vaNumber = firstVa?.va_number || body.permata_va_number || null;
    const expiryTime = parseMidtransExpiry(body.expiry_time);

    await withTransaction(async (conn) => {
      await applyPaymentTransition(conn, invoice, {
        status,
        paymentType: body.payment_type ? String(body.payment_type).slice(0, 50) : null,
        gatewayRef: body.transaction_id ? String(body.transaction_id).slice(0, 100) : null,
        vaNumber: vaNumber ? String(vaNumber).slice(0, 50) : null,
        expiryTime,
        paidTime: status === "paid" ? toDbDateTime(new Date()) : null,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/midtrans/notification error:", err);
    return NextResponse.json({ error: "Gagal memproses notifikasi" }, { status: 500 });
  }
}
