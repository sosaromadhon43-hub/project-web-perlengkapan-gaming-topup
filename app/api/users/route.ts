import { NextResponse } from "next/server";
import { parseDbDateTime, query } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";

export async function GET() {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const rows = await query<Array<Record<string, unknown>>>(
      `SELECT u.name, u.email, u.role, u.is_demo, u.created_at, bp.phone, bp.photo_url
       FROM users u
       LEFT JOIN buyer_profiles bp ON bp.user_email = u.email
       ORDER BY u.created_at ASC`
    );
    const users = rows.map((u) => ({
      name: String(u.name),
      email: String(u.email),
      role: String(u.role),
      demo: Boolean(u.is_demo),
      createdAt: parseDbDateTime(u.created_at),
      phone: u.phone ? String(u.phone) : undefined,
      photo: u.photo_url ? String(u.photo_url) : undefined,
    }));
    return NextResponse.json({ users });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ users: [], error: "Gagal memuat pengguna." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    if (!email) return NextResponse.json({ error: "Email wajib diisi" }, { status: 400 });
    if (email === guard.user?.email) {
      return NextResponse.json({ error: "Tidak dapat menghapus akun sendiri." }, { status: 400 });
    }

    const relatedRows = await query<
      Array<{ buyerOrders: number; soldItems: number; shipments: number }>
    >(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE user_email = ?) AS buyerOrders,
         (SELECT COUNT(*) FROM order_items WHERE seller_email = ?) AS soldItems,
         (SELECT COUNT(*) FROM order_shipments WHERE seller_email = ?) AS shipments`,
      [email, email, email]
    );
    const related = relatedRows[0];
    const buyerOrders = Number(related?.buyerOrders ?? 0);
    const soldItems = Number(related?.soldItems ?? 0);
    const shipments = Number(related?.shipments ?? 0);
    const reasons: string[] = [];
    if (buyerOrders > 0) reasons.push(`${buyerOrders} pesanan sebagai pembeli`);
    if (soldItems > 0) reasons.push(`${soldItems} item terjual sebagai seller`);
    if (shipments > 0) reasons.push(`${shipments} pengiriman sebagai seller`);
    if (reasons.length) {
      return NextResponse.json(
        {
          error: `Akun tidak dapat dihapus karena masih memiliki ${reasons.join(", ")}. ` +
            "Selesaikan atau arsipkan transaksi terkait terlebih dahulu.",
        },
        { status: 409 }
      );
    }

    const result = await query<{ affectedRows: number }>(
      "DELETE FROM users WHERE email = ? AND is_demo = 0",
      [email]
    );
    if (!result.affectedRows) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan atau akun demo." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/users error:", err);
    return NextResponse.json({ error: "Gagal menghapus pengguna." }, { status: 500 });
  }
}
