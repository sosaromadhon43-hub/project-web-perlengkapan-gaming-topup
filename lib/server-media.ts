import { access, unlink } from "fs/promises";
import path from "path";
import type { PoolConnection } from "mysql2/promise";
import type { ProductMedia } from "./data";
import { query, withTransaction } from "./db";
import {
  IMAGE_EXTENSIONS,
  MAX_MEDIA_PER_PRODUCT,
  MAX_PHOTOS_PER_PRODUCT,
  MAX_VIDEOS_PER_PRODUCT,
  MEDIA_URL_PREFIX,
  VIDEO_EXTENSIONS,
} from "./media";

export type MediaInput = { kind: "image" | "video"; url: string };

type ParseResult = { ok: true; media: MediaInput[] } | { ok: false; error: string };

export function uploadPath(url: string): string | null {
  if (!url.startsWith(MEDIA_URL_PREFIX) || url.includes("..")) return null;
  const name = url.slice(MEDIA_URL_PREFIX.length);
  if (!name || name.includes("/") || name.includes("\\")) return null;
  return path.join(process.cwd(), "public", "uploads", name);
}

export async function parseMediaInput(raw: unknown, requirePhoto: boolean): Promise<ParseResult> {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Format media produk tidak valid." };
  }
  if (raw.length > MAX_MEDIA_PER_PRODUCT) {
    return {
      ok: false,
      error: `Media maksimal ${MAX_MEDIA_PER_PRODUCT} item (${MAX_PHOTOS_PER_PRODUCT} foto dan ${MAX_VIDEOS_PER_PRODUCT} video).`,
    };
  }

  const media: MediaInput[] = [];
  let photos = 0;
  let videos = 0;

  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Format media produk tidak valid." };
    }
    const { kind, url } = item as Record<string, unknown>;
    if (kind !== "image" && kind !== "video") {
      return { ok: false, error: "Jenis media tidak dikenali." };
    }
    if (typeof url !== "string") {
      return { ok: false, error: "URL media tidak valid." };
    }

    const cleanUrl = url.trim();
    const filePath = uploadPath(cleanUrl);
    let ext: string;

    if (filePath) {
      ext = path.extname(filePath).slice(1).toLowerCase();
      try {
        await access(filePath);
      } catch {
        return { ok: false, error: "Berkas media tidak ditemukan di server." };
      }
    } else {
      let remote: URL;
      try {
        remote = new URL(cleanUrl);
      } catch {
        return { ok: false, error: "URL media tidak valid." };
      }
      if (remote.protocol !== "https:" && remote.protocol !== "http:") {
        return { ok: false, error: "URL media tidak valid." };
      }
      ext = path.extname(remote.pathname).slice(1).toLowerCase();
    }

    const allowed = kind === "image" ? IMAGE_EXTENSIONS : VIDEO_EXTENSIONS;
    if (!(allowed as readonly string[]).includes(ext)) {
      return {
        ok: false,
        error: kind === "image" ? "Ekstensi foto tidak didukung." : "Ekstensi video tidak didukung.",
      };
    }

    if (kind === "image") {
      photos += 1;
      if (photos > MAX_PHOTOS_PER_PRODUCT) {
        return { ok: false, error: `Foto maksimal ${MAX_PHOTOS_PER_PRODUCT} per produk.` };
      }
    } else {
      videos += 1;
      if (videos > MAX_VIDEOS_PER_PRODUCT) {
        return { ok: false, error: `Video maksimal ${MAX_VIDEOS_PER_PRODUCT} per produk.` };
      }
    }

    media.push({ kind, url: cleanUrl });
  }

  if (requirePhoto && photos < 1) {
    return { ok: false, error: "Produk baru wajib memiliki minimal 1 foto." };
  }
  return { ok: true, media };
}

function toProductMedia(row: { id: number; kind: string; url: string }): ProductMedia {
  return { id: Number(row.id), kind: row.kind === "video" ? "video" : "image", url: String(row.url) };
}

export async function loadProductMedia(productId: number): Promise<ProductMedia[]> {
  const rows = await query<Array<{ id: number; kind: string; url: string }>>(
    "SELECT id, kind, url FROM product_media WHERE product_id = ? ORDER BY sort_order ASC, id ASC",
    [productId]
  );
  return rows.map(toProductMedia);
}

export async function loadMediaForProducts(ids: number[]): Promise<Map<number, ProductMedia[]>> {
  const result = new Map<number, ProductMedia[]>();
  if (!ids.length) return result;

  const placeholders = ids.map(() => "?").join(", ");
  const rows = await query<
    Array<{ product_id: number; id: number; kind: string; url: string }>
  >(
    `SELECT product_id, id, kind, url FROM product_media
     WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`,
    ids
  );
  for (const row of rows) {
    const productId = Number(row.product_id);
    const list = result.get(productId) ?? [];
    list.push(toProductMedia(row));
    result.set(productId, list);
  }
  return result;
}

export function firstPhotoUrl(media: ProductMedia[], fallback?: string): string | undefined {
  return media.find((item) => item.kind === "image")?.url ?? fallback;
}

export async function replaceProductMedia(
  conn: PoolConnection,
  productId: number,
  media: MediaInput[]
): Promise<void> {
  await conn.execute("DELETE FROM product_media WHERE product_id = ?", [productId]);
  for (const [index, item] of media.entries()) {
    await conn.execute(
      "INSERT INTO product_media (product_id, kind, url, sort_order) VALUES (?, ?, ?, ?)",
      [productId, item.kind, item.url, index]
    );
  }
  const cover = media.find((item) => item.kind === "image")?.url ?? null;
  await conn.execute("UPDATE products SET image_url = ? WHERE id = ?", [cover, productId]);
}

export async function cleanupUnusedUploads(urls: Array<string | null | undefined>): Promise<void> {
  const unique = Array.from(new Set(urls.filter((url): url is string => Boolean(url))));
  for (const url of unique) {
    const filePath = uploadPath(url);
    if (!filePath) continue;
    try {
      const rows = await query<Array<{ total: number }>>(
        `SELECT (SELECT COUNT(*) FROM product_media WHERE url = ?)
              + (SELECT COUNT(*) FROM products WHERE image_url = ?)
              + (SELECT COUNT(*) FROM buyer_profiles WHERE photo_url = ?)
              + (SELECT COUNT(*) FROM seller_profiles WHERE logo_url = ?) AS total`,
        [url, url, url, url]
      );
      if (Number(rows[0]?.total ?? 0) > 0) continue;
      await unlink(filePath);
    } catch (err) {
      console.error("Gagal membersihkan berkas upload:", url, err);
    }
  }
}

export async function deleteProductWithMedia(id: number): Promise<void> {
  const [media, product] = await Promise.all([
    loadProductMedia(id),
    query<Array<{ image_url: string | null }>>(
      "SELECT image_url FROM products WHERE id = ? LIMIT 1",
      [id]
    ),
  ]);

  await withTransaction(async (conn) => {
    await conn.execute("DELETE FROM products WHERE id = ?", [id]);
  });
  await cleanupUnusedUploads([...media.map((item) => item.url), product[0]?.image_url]);
}
