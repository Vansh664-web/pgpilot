"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getPropertyBySlug, getPublicPropertyData } from "@/lib/data";
import type { Property, Room, Bed } from "@/lib/types";
import { inr } from "@/lib/format";
import { EnquiryForm } from "./enquiry-form";
import { MapPin, Phone, Wifi, Shield, Utensils, Zap } from "lucide-react";

export default function PublicPgPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [property, setProperty] = useState<Property | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!slug) return;
      try {
        const p = await getPropertyBySlug(slug);
        setProperty(p);
        const d = await getPublicPropertyData(p.id);
        setRooms(d.rooms); setBeds(d.beds);
      } finally { setLoading(false); }
    })();
  }, [slug]);

  if (loading) return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">Loading...</div>;
  if (!property) return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">PG not found.</div>;

  const vacant = beds.filter(b=>b.status==='vacant').length;
  const minRent = rooms.length ? Math.min(...rooms.map(r=>Number(r.monthly_rent))) : 0;
  const amenities = property.amenities || [];

  return (
    <div className="min-h-screen bg-slate-50 text-foreground">
      <header className="border-b border-border bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <div className="font-semibold text-primary">PGPilot</div>
          <a href={`tel:${property.contact_phone || ''}`} className="text-sm text-muted-foreground inline-flex items-center gap-2"><Phone className="h-4 w-4" />{property.contact_phone || 'Contact owner'}</a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div>
            <div className="rounded-3xl overflow-hidden border border-border bg-white">
              <img src={property.cover_image_url || "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80"} alt={property.name} className="w-full h-[320px] object-cover" />
            </div>
            <div className="mt-6">
              <p className="text-sm text-muted-foreground inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{property.address}, {property.city}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{property.name}</h1>
              <p className="mt-3 text-muted-foreground max-w-2xl">{property.public_description}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <div className="rounded-2xl border border-border bg-white px-4 py-3"><div className="text-xs text-muted-foreground">Starting from</div><div className="text-lg font-semibold">{inr(minRent)}/month</div></div>
                <div className="rounded-2xl border border-border bg-white px-4 py-3"><div className="text-xs text-muted-foreground">Vacant beds now</div><div className="text-lg font-semibold text-emerald-700">{vacant} available</div></div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Book a visit</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Share your details and the owner will get back to you.</p>
            <EnquiryForm propertyId={property.id} />
          </div>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-border bg-white p-6">
            <h2 className="text-lg font-semibold">Amenities</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {amenities.map(a => <span key={a} className="inline-flex items-center rounded-full bg-secondary px-3 py-1.5 text-sm text-foreground">{a}</span>)}
            </div>
          </div>
          <div className="rounded-3xl border border-border bg-white p-6">
            <h2 className="text-lg font-semibold">House rules</h2>
            <p className="mt-4 text-sm text-muted-foreground whitespace-pre-line">{property.house_rules}</p>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-white p-6">
          <h2 className="text-lg font-semibold">Location</h2>
          <p className="mt-2 text-sm text-muted-foreground">{property.address}, {property.city}</p>
          {property.maps_url && (
            <a href={property.maps_url} target="_blank" className="mt-4 inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-medium hover:bg-secondary">Open in Google Maps</a>
          )}
        </section>
      </main>
    </div>
  );
}
