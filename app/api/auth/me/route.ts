import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server-auth";

export async function GET() {
  try {
    const user = await getServerSession();
    if (!user) return NextResponse.json({ ok: false }, { status: 401 });
    return NextResponse.json({ ok: true, user });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
