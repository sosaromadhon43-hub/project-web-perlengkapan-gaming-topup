import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashPassword, requireRole, verifyPassword } from "@/lib/server-auth";

export async function PATCH(req: Request) {
  try {
    const guard = await requireRole("buyer", "seller", "admin");
    if (guard.error) return guard.error;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    const rows = await query<Array<{ password: string }>>(
      "SELECT password FROM users WHERE email = ? LIMIT 1",
      [guard.user.email]
    );
    const stored = rows[0]?.password;
    if (!stored || !verifyPassword(currentPassword, stored)) {
      return NextResponse.json({ error: "Password saat ini salah." }, { status: 400 });
    }
    if (newPassword.length < 6 || newPassword.length > 255) {
      return NextResponse.json({ error: "Password baru harus 6-255 karakter." }, { status: 400 });
    }
    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: "Password baru tidak boleh sama dengan password saat ini." },
        { status: 400 }
      );
    }

    await query("UPDATE users SET password = ? WHERE email = ?", [
      hashPassword(newPassword),
      guard.user.email,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/auth/password error:", err);
    return NextResponse.json({ error: "Gagal mengubah password." }, { status: 500 });
  }
}
