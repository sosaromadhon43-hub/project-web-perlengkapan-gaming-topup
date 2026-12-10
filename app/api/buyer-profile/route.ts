import { access, readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { PHONE_REGEX } from "@/lib/checkout-validation";
import { query, withTransaction } from "@/lib/db";
import { detectImageMime, MEDIA_URL_PREFIX } from "@/lib/media";
import { requireRole } from "@/lib/server-auth";
import { cleanupUnusedUploads, uploadPath } from "@/lib/server-media";

type BuyerProfileRow = {
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  photo_url: string | null;
};

const AVATAR_PREFIX = `${MEDIA_URL_PREFIX}avatar-`;
const AVATAR_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const POSTAL_REGEX = /^\d{5}$/;

const PROFILE_SELECT = `SELECT u.name, u.email, bp.phone, bp.address, bp.city, bp.postal_code, bp.photo_url
  FROM users u
  LEFT JOIN buyer_profiles bp ON bp.user_email = u.email
  WHERE u.email = ? LIMIT 1`;

function toProfile(row: BuyerProfileRow) {
  return {
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    postalCode: String(row.postal_code ?? ""),
    photo: String(row.photo_url ?? ""),
  };
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function nullable(value: string): string | null {
  return value ? value : null;
}

export async function GET() {
  try {
    const guard = await requireRole("buyer");
    if (guard.error) return guard.error;

    const rows = await query<BuyerProfileRow[]>(PROFILE_SELECT, [guard.user.email]);
    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: "Profil pembeli tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ profile: toProfile(row) });
  } catch (err) {
    console.error("GET /api/buyer-profile error:", err);
    return NextResponse.json({ error: "Gagal memuat profil pembeli." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const guard = await requireRole("buyer");
    if (guard.error) return guard.error;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const rows = await query<BuyerProfileRow[]>(PROFILE_SELECT, [guard.user.email]);
    const current = rows[0];
    if (!current) {
      return NextResponse.json({ error: "Profil pembeli tidak ditemukan." }, { status: 404 });
    }

    const name = text(body.name, "");
    if (name.length < 3 || name.length > 100) {
      return NextResponse.json({ error: "Nama harus 3-100 karakter." }, { status: 400 });
    }

    const phone = text(body.phone, String(current.phone ?? ""));
    if (phone && !PHONE_REGEX.test(phone)) {
      return NextResponse.json(
        { error: "No. HP harus berformat 08xxxxxxx, 628xxxxxxx, atau +628xxxxxxx." },
        { status: 400 }
      );
    }

    const address = text(body.address, String(current.address ?? ""));
    if (address && (address.length < 15 || address.length > 500)) {
      return NextResponse.json({ error: "Alamat harus 15-500 karakter." }, { status: 400 });
    }

    const city = text(body.city, String(current.city ?? ""));
    if (city.length > 100) {
      return NextResponse.json({ error: "Kota maksimal 100 karakter." }, { status: 400 });
    }

    const postalCode = text(body.postalCode, String(current.postal_code ?? ""));
    if (postalCode && !POSTAL_REGEX.test(postalCode)) {
      return NextResponse.json({ error: "Kode pos harus 5 digit angka." }, { status: 400 });
    }

    let photo: string | null = String(current.photo_url ?? "");
    if (body.photo !== undefined) {
      const candidate = typeof body.photo === "string" ? body.photo.trim() : "";
      if (!candidate) {
        photo = null;
      } else {
        if (!candidate.startsWith(AVATAR_PREFIX) || candidate.includes("..") || candidate.length > 255) {
          return NextResponse.json({ error: "URL foto profil tidak valid." }, { status: 400 });
        }
        const filePath = uploadPath(candidate);
        const ext = filePath ? path.extname(filePath).slice(1).toLowerCase() : "";
        if (!filePath || !AVATAR_EXTENSIONS.includes(ext)) {
          return NextResponse.json({ error: "Ekstensi foto profil tidak didukung." }, { status: 400 });
        }
        try {
          await access(filePath);
          const bytes = await readFile(filePath);
          const detected = detectImageMime(bytes);
          const expected =
            ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
          if (detected !== expected) {
            return NextResponse.json({ error: "Isi berkas bukan gambar yang valid." }, { status: 400 });
          }
        } catch (err) {
          console.error("Validasi foto profil gagal:", candidate, err);
          return NextResponse.json(
            { error: "Berkas foto profil tidak ditemukan di server." },
            { status: 400 }
          );
        }
        photo = candidate;
      }
    }

    await withTransaction(async (conn) => {
      await conn.execute("UPDATE users SET name = ? WHERE email = ?", [name, guard.user.email]);
      await conn.execute(
        `INSERT INTO buyer_profiles (user_email, phone, address, city, postal_code, photo_url)
         VALUES (?, ?, ?, ?, ?, ?)
         AS new ON DUPLICATE KEY UPDATE
           phone = new.phone,
           address = new.address,
           city = new.city,
           postal_code = new.postal_code,
           photo_url = new.photo_url`,
        [
          guard.user.email,
          nullable(phone),
          nullable(address),
          nullable(city),
          nullable(postalCode),
          nullable(photo ?? ""),
        ]
      );
    });

    if (current.photo_url && current.photo_url !== photo) {
      await cleanupUnusedUploads([current.photo_url]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/buyer-profile error:", err);
    return NextResponse.json({ error: "Gagal menyimpan profil pembeli." }, { status: 500 });
  }
}
