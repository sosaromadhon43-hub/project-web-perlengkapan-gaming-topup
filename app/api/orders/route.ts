import { NextResponse } from "next/server";
import { parseDbDateTime, query } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";
import type { Order, OrderItem, OrderStatus, PaymentMethod, ShipStatus } from "@/lib/orders";

export async function GET() {
  try {
    const guard = await requireRole("buyer", "seller", "admin");
    if (guard.error) return guard.error;
    const user = guard.user;

    let orderRows: Array<Record<string, unknown>>;
    if (user.role === "buyer") {
      orderRows = await query<Array<Record<string, unknown>>>(
        "SELECT * FROM orders WHERE user_email = ? ORDER BY created_at DESC",
        [user.email]
      );
    } else if (user.role === "seller") {
      orderRows = await query<Array<Record<string, unknown>>>(
        `SELECT o.* FROM orders o
         WHERE EXISTS (
           SELECT 1 FROM order_items i
           WHERE i.invoice = o.invoice AND i.seller_email = ?
         )
         ORDER BY o.created_at DESC`,
        [user.email]
      );
    } else {
      orderRows = await query<Array<Record<string, unknown>>>("SELECT * FROM orders ORDER BY created_at DESC");
    }

    if (!orderRows.length) return NextResponse.json({ orders: [] });

    const invoices = orderRows.map((o) => String(o.invoice));
    const placeholders = invoices.map(() => "?").join(", ");
    const itemRows = await query<Array<Record<string, unknown>>>(
      `SELECT * FROM order_items WHERE invoice IN (${placeholders}) ORDER BY id ASC`,
      invoices
    );
    const shipRows = await query<Array<Record<string, unknown>>>(
      `SELECT * FROM order_shipments WHERE invoice IN (${placeholders})`,
      invoices
    );

    const itemsByInv = new Map<string, OrderItem[]>();
    for (const r of itemRows) {
      const inv = String(r.invoice);
      const list = itemsByInv.get(inv) ?? [];
      list.push({
        id: r.id ? Number(r.id) : undefined,
        kind: r.kind === "topup" ? "topup" : "product",
        productId: r.product_id ? Number(r.product_id) : undefined,
        sellerEmail: r.seller_email ? String(r.seller_email) : undefined,
        name: String(r.name),
        detail: r.detail ? String(r.detail) : undefined,
        qty: Number(r.qty),
        price: Number(r.price),
        shipStatus: r.ship_status ? (String(r.ship_status) as ShipStatus) : undefined,
      });
      itemsByInv.set(inv, list);
    }

    const shipByInv = new Map<string, Record<string, ShipStatus>>();
    const trackingByInv = new Map<string, Record<string, string>>();
    for (const s of shipRows) {
      const inv = String(s.invoice);
      const seller = String(s.seller_email);
      const shipMap = shipByInv.get(inv) ?? {};
      shipMap[seller] = String(s.ship_status) as ShipStatus;
      shipByInv.set(inv, shipMap);
      if (s.tracking_number) {
        const trackingMap = trackingByInv.get(inv) ?? {};
        trackingMap[seller] = String(s.tracking_number);
        trackingByInv.set(inv, trackingMap);
      }
    }

    const orders: Order[] = orderRows.map((o) => {
      const inv = String(o.invoice);
      return {
        invoice: inv,
        userEmail: String(o.user_email),
        userName: String(o.user_name),
        recipient: o.recipient ? String(o.recipient) : undefined,
        phone: o.phone ? String(o.phone) : undefined,
        address: o.address ? String(o.address) : undefined,
        items: itemsByInv.get(inv) ?? [],
        subtotal: Number(o.subtotal),
        shipping: Number(o.shipping),
        total: Number(o.total),
        method: String(o.method) as PaymentMethod,
        channel: o.channel ? String(o.channel) : undefined,
        snapToken: user.role === "buyer" && o.snap_token ? String(o.snap_token) : undefined,
        snapRedirectUrl:
          user.role === "buyer" && o.snap_redirect_url ? String(o.snap_redirect_url) : undefined,
        gatewayRef: o.gateway_ref ? String(o.gateway_ref) : undefined,
        vaNumber: user.role === "admin" && o.va_number ? String(o.va_number) : undefined,
        status: String(o.status) as OrderStatus,
        expiresAt: parseDbDateTime(o.expires_at),
        createdAt: parseDbDateTime(o.created_at) ?? new Date(0).toISOString(),
        paidAt: parseDbDateTime(o.paid_at),
        shipStatus: shipByInv.get(inv) ?? {},
        trackingNumber: trackingByInv.get(inv) ?? {},
      };
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ orders: [], error: "Gagal memuat pesanan." }, { status: 500 });
  }
}
