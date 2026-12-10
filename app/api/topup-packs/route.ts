import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getServerSession, requireRole } from "@/lib/server-auth";
import {
  isDuplicateError,
  parseGameId,
  parseInteger,
  parseLabel,
} from "./validation";

export const dynamic = "force-dynamic";

type PackRow = {
  id: number;
  game_id: string;
  label: string;
  price: number;
  active: number;
  sort_order: number;
};

function toPack(row: PackRow) {
  return {
    id: Number(row.id),
    gameId: String(row.game_id),
    label: String(row.label),
    price: Number(row.price),
    active: Number(row.active) === 1,
    sortOrder: Number(row.sort_order),
  };
}

export async function GET(req: Request) {
  try {
    const includeInactive = new URL(req.url).searchParams.get("includeInactive") === "1";
    if (includeInactive) {
      const session = await getServerSession();
      if (!session || session.role !== "admin") {
        return NextResponse.json({ error: "Akses tidak diizinkan untuk peran ini." }, { status: 403 });
      }
    }

    const rows = await query<PackRow[]>(
      includeInactive
        ? "SELECT id, game_id, label, price, active, sort_order FROM topup_packs ORDER BY game_id ASC, sort_order ASC, id ASC"
        : "SELECT id, game_id, label, price, active, sort_order FROM topup_packs WHERE active = 1 ORDER BY game_id ASC, sort_order ASC, id ASC"
    );
    return NextResponse.json({ packs: rows.map(toPack) });
  } catch (err) {
    console.error("GET /api/topup-packs error:", err);
    return NextResponse.json({ packs: [], error: "Gagal memuat paket top up." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const guard = await requireRole("admin");
    if (guard.error) return guard.error;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const gameId = parseGameId(body.gameId);
    const label = parseLabel(body.label);
    const price = parseInteger(body.price, 1000, 10000000);
    const sortOrder =
      body.sortOrder === undefined ? 0 : parseInteger(body.sortOrder, 0, 999);
    if (!gameId || !label || price === null || sortOrder === null) {
      return NextResponse.json({ error: "Data paket top up tidak valid." }, { status: 400 });
    }

    const existing = await query<Array<{ id: number }>>(
      "SELECT id FROM topup_packs WHERE game_id = ? AND label = ? LIMIT 1",
      [gameId, label]
    );
    if (existing.length) {
      return NextResponse.json({ error: "Paket dengan nama itu sudah ada." }, { status: 409 });
    }

    await query(
      "INSERT INTO topup_packs (game_id, label, price, active, sort_order) VALUES (?, ?, ?, 1, ?)",
      [gameId, label, price, sortOrder]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: "Paket dengan nama itu sudah ada." }, { status: 409 });
    }
    console.error("POST /api/topup-packs error:", err);
    return NextResponse.json({ error: "Gagal menambah paket top up." }, { status: 500 });
  }
}
