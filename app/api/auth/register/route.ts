import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { hashPassword, setSessionCookie, type Role } from "@/lib/server-auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const conn = await getPool().getConnection();
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Data registrasi tidak valid." }, { status: 400 });
    }
    const { name, email, password, role } = body as Record<string, unknown>;
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      (role !== "buyer" && role !== "seller")
    ) {
      return NextResponse.json({ ok: false, error: "Data registrasi tidak valid." }, { status: 400 });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 3 || cleanName.length > 100) {
      return NextResponse.json(
        { ok: false, error: "Nama harus 3-100 karakter." },
        { status: 400 }
      );
    }
    if (cleanEmail.length > 150 || !EMAIL_RE.test(cleanEmail)) {
      return NextResponse.json({ ok: false, error: "Format email tidak valid." }, { status: 400 });
    }
    if (password.length < 6 || password.length > 255) {
      return NextResponse.json(
        { ok: false, error: "Password harus 6-255 karakter." },
        { status: 400 }
      );
    }

    const existing = await conn.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [cleanEmail]
    );
    if ((existing[0] as unknown[]).length) {
      return NextResponse.json({ ok: false, error: "Email sudah digunakan." }, { status: 409 });
    }

    await conn.beginTransaction();
    await conn.execute(
      "INSERT INTO users (name, email, password, role, is_demo) VALUES (?, ?, ?, ?, 0)",
      [cleanName, cleanEmail, hashPassword(password), role]
    );
    if (role === "seller") {
      await conn.execute(
        "INSERT IGNORE INTO seller_profiles (seller_email, name, contact_email) VALUES (?, ?, ?)",
        [cleanEmail, cleanName, cleanEmail]
      );
    }
    await conn.commit();

    const user = { name: cleanName, email: cleanEmail, role: role as Role };
    const res = NextResponse.json({ ok: true, user });
    setSessionCookie(res, user);
    return res;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* ignored */
    }
    const code = (err as { code?: string } | null)?.code;
    if (code === "ER_DUP_ENTRY") {
      return NextResponse.json({ ok: false, error: "Email sudah digunakan." }, { status: 409 });
    }
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan akun ke database." },
      { status: 500 }
    );
  } finally {
    conn.release();
  }
}
