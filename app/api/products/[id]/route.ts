import { NextResponse } from "next/server";
import { query, withTransaction } from "@/lib/db";
import {
  cleanupUnusedUploads,
  deleteProductWithMedia,
  firstPhotoUrl,
  loadProductMedia,
  parseMediaInput,
  replaceProductMedia,
  type MediaInput,
} from "@/lib/server-media";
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

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function canManageProduct(id: number): Promise<{ ok: boolean; response?: NextResponse }> {
  const guard = await requireRole("seller", "admin");
  if (guard.error) return { ok: false, response: guard.error };

  const rows = await query<Array<{ seller_email: string }>>(
    "SELECT seller_email FROM products WHERE id = ? LIMIT 1",
    [id]
  );
  if (!rows.length || (guard.user.role === "seller" && rows[0].seller_email !== guard.user.email)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 }),
    };
  }
  return { ok: true };
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await context.params).id);
    if (id === null) return NextResponse.json({ error: "ID produk tidak valid." }, { status: 400 });
    const access = await canManageProduct(id);
    if (!access.ok) return access.response;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(body, "hidden")) {
      const session = await getServerSession();
      if (session?.role !== "admin") {
        return NextResponse.json(
          { error: "Hanya admin yang dapat mengubah visibilitas produk." },
          { status: 403 }
        );
      }
      if (typeof body.hidden !== "boolean") {
        return NextResponse.json({ error: "Nilai visibilitas produk tidak valid." }, { status: 400 });
      }
    }
    const hasMedia = Object.prototype.hasOwnProperty.call(body, "media");
    let media: MediaInput[] = [];
    if (hasMedia) {
      const parsed = await parseMediaInput(body.media, false);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      media = parsed.media;
    }
    const previousMedia = hasMedia ? await loadProductMedia(id) : [];

    const sets: string[] = [];
    const params: Array<string | number | null> = [];

    if (Object.prototype.hasOwnProperty.call(body, "hidden")) {
      sets.push("hidden = ?");
      params.push(body.hidden ? 1 : 0);
    }
    const name = text(body.name, 150);
    if (name !== null) {
      sets.push("name = ?");
      params.push(name);
    }
    const slug = text(body.slug, 50);
    if (slug !== null) {
      sets.push("slug = ?");
      params.push(slug);
    }
    const cat = text(body.cat, 50);
    if (cat !== null) {
      sets.push("cat = ?");
      params.push(cat);
    }
    if (body.price !== undefined) {
      const price = parseProductPrice(body.price);
      if (price === null) return NextResponse.json({ error: PRICE_ERROR }, { status: 400 });
      sets.push("price = ?");
      params.push(price);
    }
    if (body.stock !== undefined) {
      const stock = parseProductStock(body.stock);
      if (stock === null) return NextResponse.json({ error: STOCK_ERROR }, { status: 400 });
      sets.push("stock = ?");
      params.push(stock);
    }
    if (body.desc !== undefined) {
      sets.push("description = ?");
      params.push(typeof body.desc === "string" ? body.desc.trim().slice(0, 5000) : "");
    }
    if (body.tag !== undefined) {
      sets.push("tag = ?");
      params.push(text(body.tag, 50));
    }
    if (body.tint !== undefined) {
      sets.push("tint = ?");
      params.push(text(body.tint, 100));
    }
    if (!hasMedia && body.image !== undefined) {
      const image = text(body.image, 255);
      sets.push("image_url = ?");
      params.push(image && (image.startsWith("/uploads/") || /^https?:\/\//i.test(image)) ? image : null);
    }
    if (sets.length === 0 && !hasMedia) {
      return NextResponse.json({ error: "Tidak ada perubahan yang dikirim." }, { status: 400 });
    }

    await withTransaction(async (conn) => {
      if (sets.length) {
        await conn.execute(`UPDATE products SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
      }
      if (hasMedia) await replaceProductMedia(conn, id, media);
    });

    if (hasMedia) {
      const kept = new Set(media.map((item) => item.url));
      await cleanupUnusedUploads(previousMedia.map((item) => item.url).filter((url) => !kept.has(url)));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/products/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui produk." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await context.params).id);
    if (id === null) return NextResponse.json({ error: "ID produk tidak valid." }, { status: 400 });
    const access = await canManageProduct(id);
    if (!access.ok) return access.response;

    await deleteProductWithMedia(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/products/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus produk." }, { status: 500 });
  }
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await context.params).id);
    if (id === null) return NextResponse.json({ error: "ID produk tidak valid." }, { status: 400 });
    const session = await getServerSession();
    const canManage = session?.role === "seller" || session?.role === "admin";
    const rows = await query<Array<Record<string, unknown>>>(
      canManage
        ? "SELECT * FROM products WHERE id = ? LIMIT 1"
        : "SELECT * FROM products WHERE id = ? AND hidden = 0 LIMIT 1",
      [id]
    );
    if (!rows.length) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    if (
      session?.role === "seller" &&
      String(rows[0].seller_email) !== session.email
    ) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }

    const p = rows[0];
    const media = await loadProductMedia(id);
    const cover = p.image_url ? String(p.image_url) : undefined;
    return NextResponse.json({
      product: {
        id: Number(p.id),
        sellerEmail: String(p.seller_email),
        slug: String(p.slug),
        cat: String(p.cat),
        name: String(p.name),
        price: Number(p.price),
        desc: p.description == null ? "" : String(p.description),
        tag: p.tag ? String(p.tag) : "",
        tint: p.tint ? String(p.tint) : "",
        image: firstPhotoUrl(media, cover),
        media,
        stock: Number(p.stock ?? 0),
        hidden: Boolean(p.hidden),
      },
    });
  } catch (err) {
    console.error("GET /api/products/[id] error:", err);
    return NextResponse.json({ error: "Gagal memuat produk." }, { status: 500 });
  }
}
