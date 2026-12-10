import type { ResultSetHeader } from "mysql2/promise";
import { NextResponse } from "next/server";
import { tintFor } from "@/lib/data";
import { query, withTransaction } from "@/lib/db";
import { firstPhotoUrl, loadMediaForProducts, parseMediaInput } from "@/lib/server-media";
import { getServerSession, requireRole } from "@/lib/server-auth";

const MAX_PRODUCT_PRICE = 2_147_483_647;
const MAX_PRODUCT_STOCK = 100_000;
const PRICE_ERROR =
  "Harga produk harus bilangan bulat positif (contoh: 50000 atau 50.000) dan maksimal 2.147.483.647.";
const STOCK_ERROR = "Stok harus bilangan bulat antara 0 sampai 100000.";

function parseProductPrice(raw: unknown): number | null {
  let price: number;
  if (typeof raw === "number") {
    price = raw;
  } else if (typeof raw === "string") {
    const value = raw.trim();
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value)) return null;
    price = Number(value.replace(/\./g, ""));
  } else {
    return null;
  }
  if (!Number.isFinite(price) || !Number.isInteger(price)) return null;
  if (price <= 0 || price > MAX_PRODUCT_PRICE) return null;
  return price;
}

function parseProductStock(raw: unknown): number | null {
  let stock: number;
  if (typeof raw === "number") {
    stock = raw;
  } else if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    stock = Number(raw.trim());
  } else {
    return null;
  }
  if (!Number.isSafeInteger(stock) || stock < 0 || stock > MAX_PRODUCT_STOCK) return null;
  return stock;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const session = await getServerSession();
    const canManage = session?.role === "seller" || session?.role === "admin";
    const includeHidden = searchParams.get("includeHidden") === "1" && canManage;

    let rows: Array<Record<string, unknown>>;
    if (includeHidden && session?.role === "seller") {
      rows = await query<Array<Record<string, unknown>>>(
        "SELECT * FROM products WHERE seller_email = ? ORDER BY id DESC",
        [session.email]
      );
    } else if (includeHidden) {
      rows = await query<Array<Record<string, unknown>>>("SELECT * FROM products ORDER BY id DESC");
    } else {
      rows = await query<Array<Record<string, unknown>>>(
        "SELECT * FROM products WHERE hidden = 0 ORDER BY id DESC"
      );
    }
    const mediaByProduct = await loadMediaForProducts(rows.map((p) => Number(p.id)));

    const products = rows.map((p) => {
      const id = Number(p.id);
      const media = mediaByProduct.get(id) ?? [];
      const cover = p.image_url ? String(p.image_url) : undefined;
      return {
        id,
        sellerEmail: String(p.seller_email),
        slug: String(p.slug),
        cat: String(p.cat),
        name: String(p.name),
        price: Number(p.price),
        desc: p.description == null ? "" : String(p.description),
        tag: p.tag ? String(p.tag) : "",
        tint: p.tint ? String(p.tint) : tintFor(String(p.slug)),
        image: firstPhotoUrl(media, cover),
        media,
        stock: Number(p.stock ?? 0),
        hidden: Boolean(p.hidden),
      };
    });

    return NextResponse.json({ products });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json({ products: [], error: "Gagal memuat produk." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const guard = await requireRole("seller", "admin");
    if (guard.error) return guard.error;
    const sellerEmail = guard.user.email;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const price = parseProductPrice(body.price);
    if (price === null) return NextResponse.json({ error: PRICE_ERROR }, { status: 400 });
    const stock = body.stock === undefined ? 0 : parseProductStock(body.stock);
    if (stock === null) return NextResponse.json({ error: STOCK_ERROR }, { status: 400 });

    const slug = text(body.slug, 50);
    const cat = text(body.cat, 50);
    const name = text(body.name, 150);
    if (!slug || !cat || !name) {
      return NextResponse.json(
        { error: "Slug, kategori, dan nama produk wajib diisi." },
        { status: 400 }
      );
    }

    const parsedMedia = await parseMediaInput(body.media, true);
    if (!parsedMedia.ok) {
      return NextResponse.json({ error: parsedMedia.error }, { status: 400 });
    }

    const desc = typeof body.desc === "string" ? body.desc.trim().slice(0, 5000) : "";
    const tint = text(body.tint, 100) ?? tintFor(slug);
    const cover = parsedMedia.media.find((item) => item.kind === "image")?.url ?? null;

    const productId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO products (seller_email, slug, cat, name, price, description, tag, tint, image_url, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [sellerEmail, slug, cat, name, price, desc, text(body.tag, 50), tint, cover, stock]
      );
      const id = Number(result.insertId);
      for (const [index, item] of parsedMedia.media.entries()) {
        await conn.execute(
          "INSERT INTO product_media (product_id, kind, url, sort_order) VALUES (?, ?, ?, ?)",
          [id, item.kind, item.url, index]
        );
      }
      return id;
    });

    return NextResponse.json({ ok: true, id: productId });
  } catch (err) {
    console.error("POST /api/products error:", err);
    return NextResponse.json({ error: "Gagal menyimpan produk." }, { status: 500 });
  }
}
