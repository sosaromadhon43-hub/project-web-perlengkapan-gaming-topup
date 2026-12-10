import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";
import {
  isDuplicateError,
  parseActive,
  parseInteger,
  parseLabel,
} from "../validation";

type UpdateBody = Record<string, unknown>;

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const id = Number((await context.params).id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID paket tidak valid." }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as UpdateBody;
    const sets: string[] = [];
    const values: Array<string | number> = [];

    if (body.label !== undefined) {
      const label = parseLabel(body.label);
      if (!label) return NextResponse.json({ error: "Data paket top up tidak valid." }, { status: 400 });
      sets.push("label = ?");
      values.push(label);
    }
    if (body.price !== undefined) {
      const price = parseInteger(body.price, 1000, 10000000);
      if (price === null) return NextResponse.json({ error: "Data paket top up tidak valid." }, { status: 400 });
      sets.push("price = ?");
      values.push(price);
    }
    if (body.active !== undefined) {
      const active = parseActive(body.active);
      if (active === null) return NextResponse.json({ error: "Data paket top up tidak valid." }, { status: 400 });
      sets.push("active = ?");
      values.push(active ? 1 : 0);
    }
    if (body.sortOrder !== undefined) {
      const sortOrder = parseInteger(body.sortOrder, 0, 999);
      if (sortOrder === null) return NextResponse.json({ error: "Data paket top up tidak valid." }, { status: 400 });
      sets.push("sort_order = ?");
      values.push(sortOrder);
    }
    if (!sets.length) {
      return NextResponse.json({ error: "Tidak ada data paket yang diubah." }, { status: 400 });
    }

    if (body.label !== undefined) {
      const label = parseLabel(body.label);
      if (label) {
        const existing = await query<Array<{ id: number }>>(
          "SELECT id FROM topup_packs WHERE game_id = (SELECT game_id FROM topup_packs WHERE id = ?) AND label = ? AND id <> ? LIMIT 1",
          [id, label, id]
        );
        if (existing.length) {
          return NextResponse.json({ error: "Paket dengan nama itu sudah ada." }, { status: 409 });
        }
      }
    }

    const result = await query<{ affectedRows: number }>(
      `UPDATE topup_packs SET ${sets.join(", ")} WHERE id = ?`,
      [...values, id]
    );
    if (!result.affectedRows) {
      return NextResponse.json({ error: "Paket top up tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: "Paket dengan nama itu sudah ada." }, { status: 409 });
    }
    console.error("PATCH /api/topup-packs/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui paket top up." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const id = Number((await context.params).id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID paket tidak valid." }, { status: 400 });
    }

    const result = await query<{ affectedRows: number }>("DELETE FROM topup_packs WHERE id = ?", [id]);
    if (!result.affectedRows) {
      return NextResponse.json({ error: "Paket top up tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/topup-packs/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus paket top up." }, { status: 500 });
  }
}
