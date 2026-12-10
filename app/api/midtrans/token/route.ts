import { NextResponse } from "next/server";
import type { PoolConnection } from "mysql2/promise";
import { getPool, parseDbDateTime, toDbDateTime } from "@/lib/db";
import {
  validateCheckoutFields,
  type CheckoutFieldErrors,
  type CheckoutFields,
} from "@/lib/checkout-validation";
import { games } from "@/lib/data";
import { shippingForItems, shippingLines, shippingSellerEmails } from "@/lib/shipping";
import {
  createCoreClient,
  createSnapClient,
  hasMidtransServerKey,
  NON_CASH_CHANNELS_BY_METHOD,
} from "@/lib/midtrans";
import type { Order, OrderItem, PaymentMethod } from "@/lib/orders";
import { requireRole, type SessionUser } from "@/lib/server-auth";
import { formatTopupDetail, parseTopupDetail, parseTopupName, validateTopupId } from "@/lib/topup";

const MAX_INT = 2147483647;
const MAX_MIDTRANS_NAME_LENGTH = 50;
const MAX_ORDER_DETAIL_LENGTH = 150;
const PAYMENT_WINDOW_MS = 60 * 60 * 1000;
const PAYMENT_METHODS: PaymentMethod[] = ["qris", "va", "ewallet", "card"];

type BindValue = string | number | null;
type RawItem = Partial<OrderItem> | null | undefined;
type ProductRow = {
  id: number;
  name: string;
  price: number;
  seller_email: string;
  cat: string;
  stock: number;
};
type TopupPackRow = { label: string; price: number };
type OrderRow = {
  invoice: string;
  user_email: string;
  user_name: string;
  recipient: string | null;
  phone: string | null;
  address: string | null;
  method: string;
  shipping: number;
  status: string;
  expires_at: unknown;
};

class BadRequestError extends Error {}
class ForbiddenError extends Error {}

class CheckoutValidationError extends BadRequestError {
  fields: CheckoutFieldErrors;

  constructor(fields: CheckoutFieldErrors, requiresShipping: boolean) {
    super(requiresShipping ? "Periksa data pengiriman." : "Periksa data pemesan.");
    this.fields = fields;
  }
}

function validateOrderFields(fields: CheckoutFields, requiresShipping: boolean) {
  const fieldErrors = validateCheckoutFields(fields, { requireShipping: requiresShipping });
  if (Object.keys(fieldErrors).length > 0) {
    throw new CheckoutValidationError(fieldErrors, requiresShipping);
  }
}

function bindValue(value: unknown): BindValue {
  if (typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return toDbDateTime(value);
  return null;
}

function requiredBindValue(value: unknown, label: string): string | number {
  const bound = bindValue(value);
  if (bound === null || bound === "") throw new BadRequestError(`${label} tidak valid.`);
  return bound;
}

function sanitize(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function bindMethod(value: unknown): PaymentMethod {
  const method = requiredBindValue(value, "Metode pembayaran");
  if (!PAYMENT_METHODS.includes(method as PaymentMethod)) {
    throw new BadRequestError("Metode pembayaran tidak valid.");
  }
  return method as PaymentMethod;
}

function normalizeInteger(value: unknown, label: string, min = 0, max = MAX_INT): number {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new BadRequestError(`${label} tidak valid.`);
    text = String(value);
  } else if (typeof value === "string") {
    text = value.trim();
    if (!/^\d+$/.test(text) && !/^\d{1,3}(?:\.\d{3})+$/.test(text)) {
      throw new BadRequestError(`${label} harus bilangan bulat.`);
    }
    text = text.replace(/\./g, "");
  } else {
    throw new BadRequestError(`${label} tidak valid.`);
  }
  if (!/^\d+$/.test(text)) throw new BadRequestError(`${label} harus bilangan bulat.`);
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new BadRequestError(`${label} di luar rentang yang diizinkan.`);
  }
  return parsed;
}

async function readRows<T>(conn: PoolConnection, sql: string, params: BindValue[]): Promise<T> {
  const [rows] = await conn.execute(sql, params);
  return rows as unknown as T;
}

async function trustedItems(
  conn: PoolConnection,
  rawItems: RawItem[],
  options: { preservePrice?: boolean; reopenTopup?: boolean } = {}
): Promise<OrderItem[]> {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) {
    throw new BadRequestError("Item pesanan tidak valid.");
  }

  const items: OrderItem[] = [];
  const requestedByProduct = new Map<number, number>();
  for (let idx = 0; idx < rawItems.length; idx += 1) {
    const raw = rawItems[idx] ?? {};
    const qty = normalizeInteger(raw.qty, `Jumlah item ${idx + 1}`, 1, 100);

    if (raw.kind === "product") {
      const productId = normalizeInteger(raw.productId, `ID produk item ${idx + 1}`, 1);
      const rows = await readRows<ProductRow[]>(
        conn,
        "SELECT id, name, price, seller_email, cat, stock FROM products WHERE id = ? AND hidden = 0 LIMIT 1 FOR UPDATE",
        [productId]
      );
      if (!rows.length) {
        throw new BadRequestError(`Produk item ${idx + 1} tidak tersedia.`);
      }
      const row = rows[0];
      const productName = String(row.name).trim();
      const name = sanitize(productName, MAX_MIDTRANS_NAME_LENGTH);
      if (!name) throw new BadRequestError(`Nama produk item ${idx + 1} tidak valid.`);

      const stock = Math.max(0, Number(row.stock ?? 0));
      const requested = (requestedByProduct.get(productId) ?? 0) + qty;
      if (!Number.isSafeInteger(stock) || requested > stock) {
        throw new BadRequestError(`Stok '${productName}' tidak mencukupi.`);
      }
      requestedByProduct.set(productId, requested);

      const storedPrice = options.preservePrice
        ? normalizeInteger(raw.price, `Harga produk item ${idx + 1}`, 1)
        : null;
      items.push({
        kind: "product",
        productId,
        name,
        detail: sanitize(row.cat, MAX_ORDER_DETAIL_LENGTH),
        qty,
        price: storedPrice ?? normalizeInteger(row.price, `Harga produk item ${idx + 1}`, 1),
        sellerEmail: String(row.seller_email),
      });
      continue;
    }

    if (raw.kind === "topup") {
      if (qty !== 1) throw new BadRequestError("Top up game hanya boleh satu paket per transaksi.");
      const gameId = sanitize(raw.gameId, 50);
      const game = games.find((item) => item.id === gameId);
      if (!game) throw new BadRequestError("Game top up tidak dikenal.");

      const packLabel = sanitize(raw.packLabel, 100);
      if (!packLabel) throw new BadRequestError(`Paket top up item ${idx + 1} belum dipilih.`);
      const playerId = sanitize(raw.playerId, 50);
      const zoneId = sanitize(raw.zoneId, 20);
      const idError = validateTopupId(gameId, playerId, zoneId);
      if (idError) throw new BadRequestError(idError);

      if (options.reopenTopup) {
        const price = normalizeInteger(raw.price, `Harga paket item ${idx + 1}`, 1, MAX_INT);
        const detail = formatTopupDetail(gameId, playerId, zoneId);
        if (detail.length > MAX_ORDER_DETAIL_LENGTH) {
          throw new BadRequestError("Detail akun game terlalu panjang.");
        }
        items.push({
          kind: "topup",
          name: `${game.name} - ${packLabel}`,
          detail,
          qty: 1,
          price,
          gameId,
          packLabel,
          playerId,
          zoneId: zoneId || undefined,
        });
        continue;
      }

      const rows = await readRows<TopupPackRow[]>(
        conn,
        "SELECT label, price FROM topup_packs WHERE game_id = ? AND label = ? AND active = 1 LIMIT 1",
        [gameId, packLabel]
      );
      if (!rows.length) {
        throw new BadRequestError(`Paket top up "${packLabel}" tidak tersedia untuk ${game.name}.`);
      }

      const label = sanitize(rows[0].label, 100);
      const price = normalizeInteger(rows[0].price, `Harga paket item ${idx + 1}`, 1, MAX_INT);
      const name = `${game.name} - ${label}`;
      const detail = formatTopupDetail(gameId, playerId, zoneId);
      if (detail.length > MAX_ORDER_DETAIL_LENGTH) {
        throw new BadRequestError("Detail akun game terlalu panjang.");
      }
      items.push({
        kind: "topup",
        name,
        detail,
        qty: 1,
        price,
        gameId,
        packLabel: label,
        playerId,
        zoneId: zoneId || undefined,
      });
      continue;
    }

    throw new BadRequestError(`Jenis item ${idx + 1} tidak dikenal.`);
  }
  return items;
}

function toItemDetails(items: OrderItem[]) {
  return items.map((item, idx) => ({
    id: String(item.productId ?? `ITEM-${idx + 1}`),
    price: item.price,
    quantity: item.qty,
    name: sanitize(item.name, MAX_MIDTRANS_NAME_LENGTH),
  }));
}

function totalOf<T extends { price: number; quantity: number }>(details: readonly T[]): number {
  const total = details.reduce((sum, i) => sum + i.price * i.quantity, 0);
  if (!Number.isSafeInteger(total) || total > MAX_INT) {
    throw new BadRequestError("Total transaksi di luar rentang yang diizinkan.");
  }
  return total;
}

type OrderWrite = {
  invoice: string;
  user: SessionUser;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  method: PaymentMethod;
  recipient?: string;
  phone?: string;
  address?: string;
  snapToken: string;
  snapRedirectUrl: string;
  expiresAt: Date;
  createdAt: Date;
};

async function insertOrder(conn: PoolConnection, order: OrderWrite) {
  await conn.execute(
    `INSERT INTO orders
       (invoice, user_email, user_name, recipient, phone, address, subtotal, shipping, total,
        method, snap_token, snap_redirect_url, gateway_ref, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [
      requiredBindValue(order.invoice, "Invoice"),
      requiredBindValue(order.user.email, "Email pembeli"),
      requiredBindValue(order.user.name, "Nama pembeli"),
      bindValue(order.recipient || null),
      bindValue(order.phone || null),
      bindValue(order.address || null),
      requiredBindValue(order.subtotal, "Subtotal"),
      requiredBindValue(order.shipping, "Ongkos kirim"),
      requiredBindValue(order.total, "Total"),
      requiredBindValue(order.method, "Metode pembayaran"),
      requiredBindValue(order.snapToken, "Token Midtrans"),
      requiredBindValue(order.snapRedirectUrl, "URL redirect Midtrans"),
      requiredBindValue(order.invoice, "Gateway ref"),
      toDbDateTime(order.createdAt),
      toDbDateTime(order.expiresAt),
    ]
  );

  for (const item of order.items) {
    await conn.execute(
      `INSERT INTO order_items (invoice, kind, product_id, seller_email, name, detail, qty, price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        requiredBindValue(order.invoice, "Invoice"),
        requiredBindValue(item.kind, "Jenis item"),
        bindValue(item.productId ?? null),
        bindValue(item.sellerEmail ?? null),
        requiredBindValue(item.name, "Nama item"),
        bindValue(item.detail ?? null),
        requiredBindValue(item.qty, "Jumlah item"),
        requiredBindValue(item.price, "Harga item"),
      ]
    );
  }

  const sellers = new Set(
    order.items.filter((i) => i.kind === "product" && i.sellerEmail).map((i) => i.sellerEmail as string)
  );
  for (const sellerEmail of sellers) {
    await conn.execute(
      "INSERT INTO order_shipments (invoice, seller_email, ship_status, updated_at) VALUES (?, ?, 'diproses', ?)",
      [
        requiredBindValue(order.invoice, "Invoice"),
        requiredBindValue(sellerEmail, "Email seller"),
        toDbDateTime(order.createdAt),
      ]
    );
  }
}

function toOrder(order: OrderWrite): Order {
  return {
    invoice: order.invoice,
    userEmail: order.user.email,
    userName: order.user.name,
    recipient: order.recipient,
    phone: order.phone,
    address: order.address,
    items: order.items,
    subtotal: order.subtotal,
    shipping: order.shipping,
    total: order.total,
    method: order.method,
    snapToken: order.snapToken,
    snapRedirectUrl: order.snapRedirectUrl,
    gatewayRef: order.invoice,
    status: "pending",
    expiresAt: order.expiresAt.toISOString(),
    createdAt: order.createdAt.toISOString(),
  };
}

export async function POST(req: Request) {
  try {
    const guard = await requireRole("buyer");
    if (guard.error) return guard.error;
    const user = guard.user;

    if (!hasMidtransServerKey()) {
      return NextResponse.json(
        { error: "MIDTRANS_SERVER_KEY belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const snap = createSnapClient();
    const conn = await getPool().getConnection();

    try {
      await conn.beginTransaction();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + PAYMENT_WINDOW_MS);
      let write: OrderWrite;

      if (body.reopenInvoice !== undefined) {
        const oldInv = sanitize(body.reopenInvoice, 50);
        if (!oldInv) throw new BadRequestError("Invoice tidak valid.");
        const oldRows = await readRows<OrderRow[]>(
          conn,
          "SELECT * FROM orders WHERE invoice = ? LIMIT 1",
          [oldInv]
        );
        if (!oldRows.length) throw new BadRequestError("Invoice tidak ditemukan.");
        const prev = oldRows[0];
        if (prev.user_email !== user.email) {
          throw new ForbiddenError("Akses tidak diizinkan.");
        }
        if (prev.status === "paid") {
          throw new BadRequestError("Pesanan lunas tidak dapat dibuka kembali.");
        }
        if (prev.status === "pending") {
          const expiry = parseDbDateTime(prev.expires_at);
          if (!expiry || new Date(expiry).getTime() > now.getTime()) {
            throw new BadRequestError("Pesanan masih menunggu pembayaran.");
          }
        }

        const oldItems = await readRows<Array<Record<string, unknown>>>(
          conn,
          "SELECT kind, product_id, seller_email, name, detail, qty, price FROM order_items WHERE invoice = ? ORDER BY id ASC",
          [oldInv]
        );
        if (!oldItems.length) throw new BadRequestError("Item pesanan tidak ditemukan.");
        const rawItems: RawItem[] = oldItems.map((i) => {
          const name = String(i.name ?? "");
          const detail = i.detail == null ? "" : String(i.detail);
          const common = { name, detail, qty: Number(i.qty), price: Number(i.price) };
          if (i.kind !== "topup") {
            return {
              ...common,
              kind: "product" as const,
              productId: i.product_id == null ? undefined : Number(i.product_id),
              sellerEmail: i.seller_email == null ? undefined : String(i.seller_email),
            };
          }
          const parsedName = parseTopupName(name);
          const parsedDetail = parseTopupDetail(detail);
          if (!parsedName || !parsedDetail) {
            throw new BadRequestError("Data top up pada pesanan lama tidak dapat dibuka kembali.");
          }
          return {
            ...common,
            kind: "topup" as const,
            gameId: parsedName.gameId,
            packLabel: parsedName.packLabel,
            playerId: parsedDetail.playerId,
            zoneId: parsedDetail.zoneId,
          };
        });
        const items = await trustedItems(conn, rawItems, { preservePrice: true, reopenTopup: true });
        const lineDetails = toItemDetails(items);
        const subtotal = totalOf(lineDetails);
        const shippingDetails = shippingLines(items);
        const shipping = shippingForItems(items);
        const requiresShipping = shippingSellerEmails(items).length > 0;
        const total = totalOf([...lineDetails, ...shippingDetails]);
        const method = bindMethod(prev.method);
        const recipient = sanitize(prev.recipient, 100) || user.name;
        const phone = sanitize(prev.phone, 30);
        const address = sanitize(prev.address, 5000);
        validateOrderFields({ recipient, phone, address }, requiresShipping);

        const core = createCoreClient();
        try {
          await core.transaction.expire(oldInv);
        } catch (err) {
          console.error("Gagal mengakhiri transaksi Midtrans lama:", err);
        }
        await conn.execute("UPDATE orders SET status = 'expired' WHERE invoice = ? AND status <> 'paid'", [
          oldInv,
        ]);

        const invoice = `INV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
        const tx = await snap.createTransaction({
          transaction_details: { order_id: invoice, gross_amount: total },
          expiry: { unit: "minutes", duration: 60 },
          item_details: [...lineDetails, ...shippingDetails],
          customer_details: {
            first_name: recipient,
            email: user.email,
            phone: phone || undefined,
          },
          enabled_payments: NON_CASH_CHANNELS_BY_METHOD[method] ?? NON_CASH_CHANNELS_BY_METHOD.qris,
        });

        write = {
          invoice,
          user,
          items,
          subtotal,
          shipping,
          total,
          method,
          recipient,
          phone: phone || undefined,
          address: address || undefined,
          snapToken: tx.token,
          snapRedirectUrl: tx.redirect_url,
          expiresAt,
          createdAt: now,
        };
      } else {
        const rawItems = Array.isArray(body.items) ? (body.items as RawItem[]) : [];
        const items = await trustedItems(conn, rawItems);
        const lineDetails = toItemDetails(items);
        const subtotal = totalOf(lineDetails);
        const shippingDetails = shippingLines(items);
        const shipping = shippingForItems(items);
        const requiresShipping = shippingSellerEmails(items).length > 0;
        const total = totalOf([...lineDetails, ...shippingDetails]);
        const method = bindMethod(body.method);
        const invoice = `INV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
        const recipient = sanitize(body.recipient, 100) || user.name;
        const phone = sanitize(body.phone, 30);
        const address = sanitize(body.address, 5000);
        validateOrderFields({ recipient, phone, address }, requiresShipping);

        const tx = await snap.createTransaction({
          transaction_details: { order_id: invoice, gross_amount: total },
          expiry: { unit: "minutes", duration: 60 },
          item_details: [...lineDetails, ...shippingDetails],
          customer_details: {
            first_name: recipient,
            email: user.email,
            phone: phone || undefined,
          },
          enabled_payments: NON_CASH_CHANNELS_BY_METHOD[method] ?? NON_CASH_CHANNELS_BY_METHOD.qris,
        });

        write = {
          invoice,
          user,
          items,
          subtotal,
          shipping,
          total,
          method,
          recipient,
          phone: phone || undefined,
          address: address || undefined,
          snapToken: tx.token,
          snapRedirectUrl: tx.redirect_url,
          expiresAt,
          createdAt: now,
        };
      }

      await insertOrder(conn, write);
      await conn.commit();
      return NextResponse.json({ ok: true, order: toOrder(write) });
    } catch (err) {
      try {
        await conn.rollback();
      } catch {
        return NextResponse.json({ error: "Gagal memproses transaksi di database." }, { status: 500 });
      }
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error("POST /api/midtrans/token error:", err);
    const knownError = err instanceof BadRequestError || err instanceof ForbiddenError;
    const status = err instanceof BadRequestError ? 400 : err instanceof ForbiddenError ? 403 : 500;
    const message = knownError && err instanceof Error ? err.message : "Gagal memproses transaksi Midtrans.";
    return NextResponse.json(
      {
        error: message,
        fieldErrors: err instanceof CheckoutValidationError ? err.fields : undefined,
      },
      { status }
    );
  }
}
