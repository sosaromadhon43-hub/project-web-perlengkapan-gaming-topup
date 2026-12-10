import { NextResponse } from "next/server";
import { query, toDbDateTime, withTransaction } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";

type ShipStatus = "diproses" | "dikirim" | "selesai" | "dibatalkan";

const SHIP_STATUSES = new Set<ShipStatus>(["diproses", "dikirim", "selesai", "dibatalkan"]);
const ALLOWED_NEXT: Record<ShipStatus, ShipStatus[]> = {
  diproses: ["dikirim", "dibatalkan"],
  dikirim: ["selesai"],
  selesai: [],
  dibatalkan: [],
};

type DatabaseError = Error & { code?: unknown; sqlMessage?: unknown };

function databaseDetail(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const candidate = err as DatabaseError;
  return String(candidate.sqlMessage ?? candidate.message ?? "").trim();
}

function mutationError(err: unknown): string {
  const code =
    err && typeof err === "object" ? String((err as DatabaseError).code ?? "") : "";
  if (code === "ER_NON_UNIQ_ERROR") {
    return "Gagal menyimpan status pengiriman: konflik kolom pada database.";
  }
  if (code === "ER_NO_REFERENCED_ROW_2") {
    return "Gagal menyimpan status pengiriman: data pesanan atau toko tidak ditemukan di database.";
  }
  if (code === "ER_BAD_FIELD_ERROR") {
    return "Skema database pengiriman belum sesuai: kolom tidak ditemukan.";
  }
  if (code === "ER_DATA_TOO_LONG") {
    return "Nomor resi terlalu panjang untuk disimpan di database.";
  }
  if (code.startsWith("ER_TRUNCATED_WRONG_VALUE")) {
    return "Status pengiriman tidak dikenal oleh database.";
  }
  const detail = databaseDetail(err);
  return detail
    ? `Gagal mengubah status pengiriman: ${detail}`
    : "Gagal mengubah status pengiriman di database.";
}

export async function PATCH(req: Request, context: { params: Promise<{ invoice: string }> }) {
  try {
    const guard = await requireRole("seller", "admin");
    if (guard.error) return guard.error;

    const { invoice } = await context.params;
    if (!invoice || invoice.length > 50) {
      return NextResponse.json({ error: "Invoice tidak valid." }, { status: 400 });
    }
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const sellerEmail = typeof body.sellerEmail === "string" ? body.sellerEmail.trim() : "";
    const rawStatus = String(body.shipStatus ?? "");
    if (!sellerEmail || sellerEmail.length > 150 || !SHIP_STATUSES.has(rawStatus as ShipStatus)) {
      return NextResponse.json({ error: "Data pengiriman tidak valid." }, { status: 400 });
    }
    const shipStatus = rawStatus as ShipStatus;
    if (guard.user.role === "seller" && guard.user.email !== sellerEmail) {
      return NextResponse.json({ error: "Akses tidak diizinkan untuk toko ini." }, { status: 403 });
    }
    if (body.trackingNumber !== undefined && typeof body.trackingNumber !== "string") {
      return NextResponse.json({ error: "Nomor resi tidak valid." }, { status: 400 });
    }
    const trackingNumber =
      typeof body.trackingNumber === "string" ? body.trackingNumber.trim().slice(0, 100) : "";
    if (typeof body.trackingNumber === "string" && body.trackingNumber.trim().length > 100) {
      return NextResponse.json({ error: "Nomor resi maksimal 100 karakter." }, { status: 400 });
    }

    const orderRows = await query<Array<{ status: string }>>(
      "SELECT status FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!orderRows.length) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (orderRows[0].status !== "paid") {
      return NextResponse.json(
        { error: "Status pengiriman hanya dapat diubah untuk pesanan lunas." },
        { status: 400 }
      );
    }

    const itemRows = await query<Array<{ id: number }>>(
      "SELECT id FROM order_items WHERE invoice = ? AND seller_email = ? LIMIT 1",
      [invoice, sellerEmail]
    );
    if (!itemRows.length) {
      return NextResponse.json({ error: "Toko tidak memiliki item pada pesanan ini." }, { status: 404 });
    }

    const shipmentRows = await query<
      Array<{ ship_status: string | null; tracking_number: string | null }>
    >(
      `SELECT ship_status, tracking_number FROM order_shipments
       WHERE invoice = ? AND seller_email = ? LIMIT 1`,
      [invoice, sellerEmail]
    );
    const rawCurrent = String(shipmentRows[0]?.ship_status ?? "diproses");
    const currentStatus: ShipStatus = SHIP_STATUSES.has(rawCurrent as ShipStatus)
      ? (rawCurrent as ShipStatus)
      : "diproses";

    if (guard.user.role !== "admin") {
      if (currentStatus === shipStatus) {
        return NextResponse.json({ error: "Status pengiriman tidak berubah." }, { status: 400 });
      }
      if (!ALLOWED_NEXT[currentStatus].includes(shipStatus)) {
        return NextResponse.json({ error: "Transisi status pengiriman tidak diizinkan." }, { status: 400 });
      }
    }
    if (shipStatus === "dikirim" && !trackingNumber) {
      return NextResponse.json(
        { error: "Nomor resi wajib diisi saat status diubah menjadi dikirim." },
        { status: 400 }
      );
    }

    try {
      await withTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO order_shipments (invoice, seller_email, ship_status, tracking_number, updated_at)
           VALUES (?, ?, ?, ?, ?)
           AS new ON DUPLICATE KEY UPDATE
             ship_status = new.ship_status,
             tracking_number = COALESCE(new.tracking_number, order_shipments.tracking_number),
             updated_at = new.updated_at`,
          [invoice, sellerEmail, shipStatus, trackingNumber || null, toDbDateTime(new Date())]
        );
        await conn.execute(
          "UPDATE order_items SET ship_status = ? WHERE invoice = ? AND seller_email = ?",
          [shipStatus, invoice, sellerEmail]
        );
      });
      return NextResponse.json({ ok: true });
    } catch (err) {
      console.error("Gagal menyimpan status pengiriman:", err);
      return NextResponse.json({ error: mutationError(err) }, { status: 500 });
    }
  } catch (err) {
    console.error("PATCH /api/orders/[invoice]/ship error:", err);
    return NextResponse.json({ error: mutationError(err) }, { status: 500 });
  }
}
