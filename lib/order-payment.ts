import type { PoolConnection, ResultSetHeader } from "mysql2/promise";
import type { OrderStatus } from "./orders";

/*
 * Batasan Fase 5: stok dikunci dengan SELECT ... FOR UPDATE hanya saat invoice dibuat,
 * belum dipotong saat order masih pending. Pemotongan final terjadi sekali saat status
 * bertransisi non-paid -> paid. UPDATE bersyarat mencegah stok negatif bila stok sudah
 * terpakai order lain, dan SELECT ... FOR UPDATE pada orders mencegah webhook serta sync
 * menjalankan transisi paid (dan pemotongan stok) dua kali. Bila stok habis saat pembayaran,
 * transisi dibatalkan sehingga order tetap perlu ditangani manual.
 */
export class StockUnavailableError extends Error {}

type PaymentTransition = {
  status: OrderStatus;
  paymentType?: string | null;
  gatewayRef?: string | null;
  vaNumber?: string | null;
  expiryTime?: string | null;
  paidTime?: string | null;
};

type ItemRow = { product_id: number | null; qty: number; name: string };

async function readRows<T>(conn: PoolConnection, sql: string, params: Array<string | number | null>): Promise<T> {
  const [rows] = await conn.execute(sql, params);
  return rows as unknown as T;
}

export async function applyPaymentTransition(
  conn: PoolConnection,
  invoice: string,
  transition: PaymentTransition
): Promise<void> {
  const currentRows = await readRows<Array<{ status: string }>>(
    conn,
    "SELECT status FROM orders WHERE invoice = ? FOR UPDATE",
    [invoice]
  );
  if (!currentRows.length) throw new Error("Pesanan tidak ditemukan.");

  const previousStatus = String(currentRows[0].status);
  const shouldDeductStock = transition.status === "paid" && previousStatus !== "paid";

  if (shouldDeductStock) {
    const itemRows = await readRows<ItemRow[]>(
      conn,
      "SELECT product_id, qty, name FROM order_items WHERE invoice = ? AND kind = 'product' AND product_id IS NOT NULL",
      [invoice]
    );
    const qtyByProduct = new Map<number, number>();
    for (const item of itemRows) {
      const productId = Number(item.product_id);
      const qty = Number(item.qty);
      if (!Number.isSafeInteger(productId) || productId <= 0) continue;
      if (!Number.isSafeInteger(qty) || qty <= 0) continue;
      qtyByProduct.set(productId, (qtyByProduct.get(productId) ?? 0) + qty);
    }

    for (const [productId, qty] of qtyByProduct) {
      const [result] = await conn.execute<ResultSetHeader>(
        "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
        [qty, productId, qty]
      );
      if (result.affectedRows !== 1) {
        throw new StockUnavailableError("Stok produk tidak mencukupi saat pembayaran.");
      }
    }
  }

  await conn.execute(
    `UPDATE orders
     SET status = CASE
           WHEN ? = 'paid' THEN 'paid'
           WHEN status = 'paid' THEN status
           WHEN ? = 'pending' AND status IN ('failed', 'expired') THEN status
           ELSE ?
         END,
         channel = COALESCE(?, channel),
         gateway_ref = COALESCE(?, gateway_ref),
         va_number = COALESCE(?, va_number),
         expires_at = CASE WHEN status = 'pending' THEN COALESCE(?, expires_at) ELSE expires_at END,
         paid_at = CASE WHEN ? = 'paid' AND paid_at IS NULL THEN ? ELSE paid_at END
     WHERE invoice = ?`,
    [
      transition.status,
      transition.status,
      transition.status,
      transition.paymentType ?? null,
      transition.gatewayRef ?? null,
      transition.vaNumber ?? null,
      transition.expiryTime ?? null,
      transition.status,
      transition.paidTime ?? null,
      invoice,
    ]
  );
}
