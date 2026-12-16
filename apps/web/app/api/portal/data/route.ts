import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { readPortalSession } from "@/lib/server/portal-session";
import { loadPortalData } from "@/lib/server/portal-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  try {
    const data = await loadPortalData(db, session.tenantId);
    if (!data) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Could not load portal data" }, { status: 500 });
  }
}
