import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase/client";

const site = process.env.NEXT_PUBLIC_SITE_URL || "https://pgpilot.in";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    "", "/discover", "/about", "/contact", "/terms", "/privacy", "/login", "/register",
  ].map((p) => ({ url: `${site}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.7 }));

  let propertyRoutes: MetadataRoute.Sitemap = [];
  let cityRoutes: MetadataRoute.Sitemap = [];
  try {
    const { data } = await supabase.from("properties").select("slug,city,updated_at").not("slug", "is", null);
    const rows = (data || []) as any[];
    propertyRoutes = rows.filter(r => r.slug).map((r) => ({
      url: `${site}/pg/${r.slug}`,
      lastModified: r.updated_at || undefined,
      changeFrequency: "daily",
      priority: 0.8,
    }));
    const cities = Array.from(new Set(rows.map(r => (r.city || "").trim()).filter(Boolean)));
    cityRoutes = cities.map((c) => ({ url: `${site}/city/${encodeURIComponent(c.toLowerCase())}`, changeFrequency: "weekly", priority: 0.7 }));
  } catch {}

  return [...staticRoutes, ...cityRoutes, ...propertyRoutes];
}
