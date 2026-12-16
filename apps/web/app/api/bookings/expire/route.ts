import { NextResponse } from "next/server";
import { engineDb } from "@/lib/bookings/server";
import { requireCronSecret } from "@/lib/server/studio-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cron: release expired holds and cancel the matching requests. */
export async function GET(req: Request) {
  const auth = requireCronSecret(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = engineDb();
  if (!db) return NextResponse.json({ error: "ENGINE_NOT_CONFIGURED" }, { status: 503 });

  const { data, error } = await db.rpc("expire_booking_holds");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, released: Number(data || 0) });
}
