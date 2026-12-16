import { NextRequest, NextResponse } from "next/server";
import { readPortalSession } from "@/lib/server/portal-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, tenant_id: session.tenantId });
}
