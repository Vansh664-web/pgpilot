import type { Metadata } from "next";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const name = decodeURIComponent(city);
  return {
    title: `PGs in ${name} | PGPilot`,
    description: `Find verified PGs in ${name}. Compare rent, amenities and book a visit.`,
    alternates: { canonical: `/city/${encodeURIComponent(name.toLowerCase())}` },
  };
}

export default async function CityPage({ params }: Props) {
  const { city } = await params;
  const name = decodeURIComponent(city);
  const { data } = await supabase.from("properties").select("id,name,slug,city,address,public_description,cover_image_url").ilike("city", name);
  const properties = (data || []) as any[];
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm text-muted-foreground">PGPilot marketplace</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">PGs in {name}</h1>
      <p className="mt-2 text-muted-foreground">Verified listings with transparent pricing.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {properties.map((p) => (
          <Link key={p.id} href={p.slug ? `/pg/${p.slug}` : `/discover`} className="rounded-2xl border border-border bg-card p-5 hover:shadow-sm transition-shadow">
            <div className="text-lg font-semibold">{p.name}</div>
            <div className="mt-1 text-sm text-muted-foreground">{p.address || p.city}</div>
            <p className="mt-3 text-sm text-muted-foreground line-clamp-2">{p.public_description || "View details and book a visit."}</p>
          </Link>
        ))}
        {properties.length === 0 && <div className="rounded-2xl border border-dashed border-border p-8 text-sm text-muted-foreground">No listings found in {name} yet.</div>}
      </div>
    </main>
  );
}
