import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getServerSession, requireRole } from "@/lib/server-auth";

export async function GET() {
  try {
    const rows = await query<Array<Record<string, unknown>>>(
      `SELECT seller_email, name, description, address, phone, contact_email, logo_url
       FROM seller_profiles`
    );
    const session = await getServerSession();
    const profiles: Record<string, unknown> = {};
    for (const r of rows) {
      const sellerEmail = String(r.seller_email);
      const profile: Record<string, unknown> = {
        name: String(r.name || ""),
        description: String(r.description || ""),
        logo: String(r.logo_url || ""),
      };
      if (session && (session.role === "admin" || session.email === sellerEmail)) {
        profile.address = String(r.address || "");
        profile.phone = String(r.phone || "");
        profile.email = String(r.contact_email || sellerEmail);
      }
      profiles[sellerEmail] = profile;
    }
    return NextResponse.json({ profiles });
  } catch (err) {
    console.error("GET /api/profiles error:", err);
    return NextResponse.json({ profiles: {}, error: "Gagal memuat profil toko." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const guard = await requireRole("seller");
    if (guard.error) return guard.error;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 150) : "";
    if (!name) return NextResponse.json({ error: "Nama toko wajib diisi." }, { status: 400 });

    const str = (value: unknown, max: number) =>
      typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
    const logo = str(body.logo, 1000000);
    if (logo && !logo.startsWith("/uploads/")) {
      return NextResponse.json({ error: "Logo harus diunggah melalui halaman profil." }, { status: 400 });
    }

    await query(
      `INSERT INTO seller_profiles (seller_email, name, description, address, phone, contact_email, logo_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       AS new ON DUPLICATE KEY UPDATE
         name = new.name,
         description = new.description,
         address = new.address,
         phone = new.phone,
         contact_email = new.contact_email,
         logo_url = new.logo_url`,
      [
        guard.user.email,
        name,
        str(body.description, 5000),
        str(body.address, 5000),
        str(body.phone, 30),
        str(body.email, 150),
        logo,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/profiles error:", err);
    return NextResponse.json({ error: "Gagal menyimpan profil toko." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const guard = await requireRole("seller");
    if (guard.error) return guard.error;
    const result = await query<{ affectedRows: number }>(
      "DELETE FROM seller_profiles WHERE seller_email = ?",
      [guard.user.email]
    );
    if (!result.affectedRows) {
      return NextResponse.json({ error: "Profil toko tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/profiles error:", err);
    return NextResponse.json({ error: "Gagal mereset profil toko." }, { status: 500 });
  }
}
