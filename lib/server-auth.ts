import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { query } from "./db";

export type Role = "buyer" | "seller" | "admin";
export type SessionUser = { name: string; email: string; role: Role };

export const SESSION_COOKIE = "k7_session";
const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
const configuredSecret = process.env.SESSION_SECRET?.trim();

if (!configuredSecret) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib diisi dengan string acak panjang di environment production.");
  }
  console.warn("SESSION_SECRET kosong. Gunakan string acak panjang agar sesi aman.");
}

const SECRET = configuredSecret ?? "";

type SessionPayload = SessionUser & { exp: number };

function sign(value: string) {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const value = String(stored ?? "");
  if (value.startsWith("scrypt:")) {
    const [, salt, hash] = value.split(":");
    if (!salt || !hash) return false;
    const expected = Buffer.from(hash, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
  const expected = Buffer.from(value);
  const actual = Buffer.from(password);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createSessionValue(user: SessionUser): string {
  const payload: SessionPayload = {
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function readSessionValue(value: string | undefined): SessionUser | null {
  if (!value) return null;
  const [body, signature] = value.split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.email || !payload.name || !payload.exp || payload.exp < Date.now()) return null;
    if (!["buyer", "seller", "admin"].includes(payload.role)) return null;
    return { name: payload.name, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = readSessionValue(token);
  if (!session) return null;
  const rows = await query<Array<{ name: string; email: string; role: string }>>(
    "SELECT name, email, role FROM users WHERE email = ? LIMIT 1",
    [session.email]
  );
  const row = rows[0];
  if (!row || String(row.role) !== session.role) return null;
  return { name: String(row.name), email: String(row.email), role: session.role };
}

export async function requireRole(...roles: Role[]) {
  const user = await getServerSession();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Sesi Anda telah berakhir. Silakan masuk kembali." },
        { status: 401 }
      ),
    };
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return {
      user: null,
      error: NextResponse.json({ error: "Akses tidak diizinkan untuk peran ini." }, { status: 403 }),
    };
  }
  return { user, error: null };
}

export function setSessionCookie(res: NextResponse, user: SessionUser) {
  res.cookies.set(SESSION_COOKIE, createSessionValue(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function isRole(value: unknown): value is Role {
  return value === "buyer" || value === "seller" || value === "admin";
}
