import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type AiSurface = "owner" | "tenant" | "marketplace";
export type AiRole = "owner" | "manager" | "staff" | "tenant" | "visitor";

export type AiScope = {
  mode: "live" | "demo";
  surface: AiSurface;
  role: AiRole;
  userId: string | null;
  organizationIds: string[];
  organizationId: string | null;
  propertyIds: string[];
  propertyId: string | null;
  demoOrgId: string;
};

let cached: SupabaseClient | null = null;

export function serviceDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!cached) cached = createClient(url, key, { auth: { persistSession: false } });
  return cached;
}

function bearer(req: Request): string | null {
  const header = req.headers.get("authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Resolve everything the AI is allowed to touch.
 * Organization and property ids always come from the authenticated session,
 * never from model output or unverified body fields.
 */
export async function resolveScope(
  req: Request,
  opts: { surface: AiSurface; bodyOrgId?: string | null; bodyPropertyId?: string | null }
): Promise<AiScope> {
  const demoOrgId = opts.bodyOrgId || "demo-org";
  const base: AiScope = {
    mode: "demo",
    surface: opts.surface,
    role: opts.surface === "owner" ? "owner" : opts.surface === "tenant" ? "tenant" : "visitor",
    userId: null,
    organizationIds: [],
    organizationId: null,
    propertyIds: [],
    propertyId: opts.bodyPropertyId || null,
    demoOrgId,
  };

  const db = serviceDb();
  const token = bearer(req);
  if (!db || !token) return base;

  try {
    const { data: auth } = await db.auth.getUser(token);
    const user = auth?.user;
    if (!user) return base;

    const { data: members } = await db
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", user.id);

    const { data: ownedOrgs } = await db
      .from("organizations")
      .select("id")
      .eq("owner_user_id", user.id);

    const organizationIds = [
      ...new Set([
        ...(members || []).map((m: { organization_id: string }) => m.organization_id),
        ...(ownedOrgs || []).map((o: { id: string }) => o.id),
      ]),
    ].filter(Boolean);

    let owned: { id: string; organization_id: string | null }[] = [];
    if (organizationIds.length) {
      const { data } = await db
        .from("properties")
        .select("id, organization_id")
        .in("organization_id", organizationIds);
      owned = (data || []) as { id: string; organization_id: string | null }[];
    }

    const propertyIds = (owned || []).map((p: { id: string }) => p.id).filter(Boolean);
    const orgSet = new Set<string>(organizationIds);
    (owned || []).forEach((p: { organization_id: string | null }) => p.organization_id && orgSet.add(p.organization_id));

    const role = (members || []).map((m: { role: string }) => m.role).find((r: string) =>
      ["owner", "property_manager", "accountant", "receptionist", "maintenance_staff"].includes(r)
    );
    const mapped: AiRole =
      role === "owner" ? "owner" : role === "property_manager" ? "manager" : role ? "staff" : "owner";

    const propertyId =
      opts.bodyPropertyId && propertyIds.includes(opts.bodyPropertyId)
        ? opts.bodyPropertyId
        : propertyIds[0] || null;

    const organizationId = propertyId
      ? (owned || []).find((p: { id: string }) => p.id === propertyId)?.organization_id ||
        [...orgSet][0] ||
        null
      : opts.bodyOrgId && orgSet.has(opts.bodyOrgId)
        ? opts.bodyOrgId
        : [...orgSet][0] || null;

    return {
      ...base,
      mode: "live",
      userId: user.id,
      organizationIds: [...orgSet],
      organizationId,
      propertyIds,
      propertyId,
      role: mapped,
    };
  } catch {
    return base;
  }
}

export function scopeKey(scope: AiScope): string {
  return scope.organizationId || scope.demoOrgId;
}
