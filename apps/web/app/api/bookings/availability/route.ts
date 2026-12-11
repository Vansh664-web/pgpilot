import { NextResponse } from "next/server";
import { engineDb } from "@/lib/bookings/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const propertyId = new URL(req.url).searchParams.get("propertyId");
  if (!propertyId) return NextResponse.json({ error: "propertyId is required" }, { status: 400 });

  const db = engineDb();
  if (!db) return NextResponse.json({ error: "ENGINE_NOT_CONFIGURED" }, { status: 503 });

  const { data, error } = await db.rpc("bed_availability", { p_property_id: propertyId });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    beds: (data || []).map((bed: {
      bed_id: string; room_id: string; room_name: string; bed_label: string;
      rent: number; deposit: number; is_available: boolean; held_until: string | null;
    }) => ({
      id: bed.bed_id,
      room: bed.room_name,
      label: bed.bed_label,
      rent: Number(bed.rent || 0),
      deposit: Number(bed.deposit || 0),
      available: bed.is_available,
      heldUntil: bed.held_until,
    })),
  });
}
