import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  hashPassword,
  isRole,
  setSessionCookie,
  verifyPassword,
  type Role,
} from "@/lib/server-auth";

type UserRow = {
  id: number;
  name: string;
  email: string;
  password: string;
  role: string;
};

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Data login tidak valid." }, { status: 400 });
    }

    const { role, email, password } = body as Record<string, unknown>;
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!cleanEmail || typeof password !== "string" || !password || !isRole(role)) {
      return NextResponse.json(
        { ok: false, error: "Email, password, dan peran wajib diisi." },
        { status: 400 }
      );
    }

    const rows = await query<Array<UserRow>>(
      "SELECT id, name, email, password, role FROM users WHERE email = ? LIMIT 1",
      [cleanEmail]
    );
    const user = rows[0];
    const invalid = NextResponse.json(
      { ok: false, error: "Email atau password salah." },
      { status: 401 }
    );
 const allUsers = await query("SELECT id, email FROM users");
console.log("DEBUG LOGIN:", {
  cleanEmail,
  foundUser: user,
  allUsers,
});
    if (!user || !verifyPassword(password, String(user.password))) return invalid;

    const actualRole = String(user.role) as Role;
    if (!isRole(actualRole) || actualRole !== role) {
      return NextResponse.json(
        { ok: false, error: "Peran akun tidak sesuai dengan pilihan." },
        { status: 403 }
      );
    }

    if (String(user.password).startsWith("scrypt:") === false) {
      await query("UPDATE users SET password = ? WHERE id = ?", [hashPassword(password), user.id]);
    }

    const sessionUser = { name: String(user.name), email: String(user.email), role: actualRole };
    const res = NextResponse.json({ ok: true, user: sessionUser });
    setSessionCookie(res, sessionUser);
    return res;
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ ok: false, error: "Kesalahan koneksi database." }, { status: 500 });
  }
}
