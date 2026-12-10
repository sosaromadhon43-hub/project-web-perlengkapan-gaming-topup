import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { createCoreClient } from "@/lib/midtrans";
import { requireRole } from "@/lib/server-auth";

export async function PATCH(req: Request, context: { params: Promise<{ invoice: string }> }) {
  try {
    const guard = await requireRole("buyer", "admin");
    if (guard.error) return guard.error;
    const user = guard.user;

    const { invoice } = await context.params;
    if (!invoice || invoice.length > 50) {
      return NextResponse.json({ error: "Invoice tidak valid." }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as { status?: unknown };
    const requested = String(body.status ?? "");
    if (requested !== "failed") {
      return NextResponse.json(
        {
          error:
            user.role === "admin"
              ? "Admin hanya dapat membatalkan pesanan yang menunggu pembayaran. Gunakan sinkronisasi Midtrans untuk status lain."
              : "Perubahan status tidak diizinkan.",
        },
        { status: user.role === "admin" ? 400 : 403 }
      );
    }

    const rows = await query<Array<{ status: string; user_email: string }>>(
      "SELECT status, user_email FROM orders WHERE invoice = ? LIMIT 1",
      [invoice]
    );
    if (!rows.length) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

    if (user.role === "buyer" && rows[0].user_email !== user.email) {
      return NextResponse.json({ error: "Perubahan status tidak diizinkan." }, { status: 403 });
    }
    if (rows[0].status !== "pending") {
      return NextResponse.json(
        { error: "Hanya pesanan yang menunggu pembayaran yang dapat dibatalkan." },
        { status: 400 }
      );
    }

    try {
      const core = createCoreClient();
      await core.transaction.cancel(invoice);
    } catch (err) {
      console.error("Gagal membatalkan transaksi Midtrans:", err);
    }

    await query("UPDATE orders SET status = 'failed' WHERE invoice = ? AND status = 'pending'", [
      invoice,
    ]);
    return NextResponse.json({ ok: true, status: "failed" });
  } catch (err) {
    console.error("PATCH /api/orders/[invoice] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui pesanan." }, { status: 500 });
  }
}
