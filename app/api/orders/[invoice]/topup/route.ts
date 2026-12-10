import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";
import { TOPUP_FULFILLMENT_STATUSES, type TopupFulfillmentStatus } from "@/lib/topup";

export async function PATCH(req: Request, context: { params: Promise<{ invoice: string }> }) {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const { invoice } = await context.params;
    if (!invoice || invoice.length > 50) {
      return NextResponse.json({ error: "Invoice tidak valid." }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const itemId = Number(body.itemId);
    const shipStatus = String(body.shipStatus ?? "");
    if (!Number.isSafeInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: "Item top up tidak valid." }, { status: 400 });
    }
    if (!TOPUP_FULFILLMENT_STATUSES.some((status) => status === shipStatus)) {
      return NextResponse.json({ error: "Status pemenuhan tidak dikenal." }, { status: 400 });
    }

    const orderRows = await query<Array<{ status: string }>>(
      "SELECT status FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!orderRows.length) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    if (orderRows[0].status !== "paid") {
      return NextResponse.json(
        { error: "Status pemenuhan hanya dapat diubah untuk pesanan lunas." },
        { status: 400 }
      );
    }

    const itemRows = await query<Array<{ id: number }>>(
      "SELECT id FROM order_items WHERE id = ? AND invoice = ? AND kind = 'topup' LIMIT 1",
      [itemId, invoice]
    );
    if (!itemRows.length) {
      return NextResponse.json({ error: "Item top up tidak ditemukan pada pesanan ini." }, { status: 404 });
    }

    await query("UPDATE order_items SET ship_status = ? WHERE id = ? AND invoice = ?", [
      shipStatus as TopupFulfillmentStatus,
      itemId,
      invoice,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/orders/[invoice]/topup error:", err);
    return NextResponse.json({ error: "Gagal mengubah status pemenuhan top up." }, { status: 500 });
  }
}
