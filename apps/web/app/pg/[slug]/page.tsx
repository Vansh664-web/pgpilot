import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPropertyBySlug, getPublicPropertyData } from "@/lib/data";
import { inr } from "@/lib/format";
import { EnquiryForm } from "./enquiry-form";
import { marketplaceListings } from "@/lib/ops-demo";
import { MapPin, Phone } from "lucide-react";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { slug } = await params;
    const property = await getPropertyBySlug(slug);
    const title = `${property.name} in ${property.city} | PGPilot`;
    const description = property.public_description || `Book a visit at ${property.name}, ${property.address}, ${property.city}.`;
    const url = `/pg/${property.slug}`;
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, type: "website", images: property.cover_image_url ? [property.cover_image_url] : [] },
      twitter: { card: "summary_large_image", title, description },
    };
  } catch {
    return { title: "PG listing | PGPilot" };
  }
}

export default async function PublicPgPage({ params }: Props) {
  const { slug } = await params;

  // Live listing first. The marketplace is seeded with demo PGs, and clicking
  // one used to land on a 404, so a demo slug falls back to its seed row
  // instead of pretending the listing does not exist.
  let property: any;
  let demo = false;
  let demoRent = 0;
  try {
    property = await getPropertyBySlug(slug);
  } catch {
    const listing = marketplaceListings.find((l) => l.slug === slug);
    if (!listing) notFound();
    demo = true;
    demoRent = listing.rent;
    property = {
      id: listing.id,
      name: listing.name,
      city: listing.city,
      address: listing.locality,
      slug: listing.slug,
      amenities: listing.amenities,
      contact_phone: null,
      cover_image_url: null,
      public_description: `${listing.sharing} sharing ${listing.gender.toLowerCase()} PG in ${listing.locality}, ${listing.city}${listing.food ? ", mess included" : ""}.`,
      house_rules: "This is a demo listing. Visit the property and confirm house rules with the owner.",
    };
  }

  const { rooms, beds } = demo
    ? { rooms: [] as any[], beds: [] as any[] }
    : await getPublicPropertyData(property.id);
  const vacant = demo ? null : beds.filter((b: any) => b.status === "vacant").length;
  const minRent = demo ? demoRent : rooms.length ? Math.min(...rooms.map((r: any) => Number(r.monthly_rent))) : 0;
  const amenities = property.amenities || [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: property.name,
    address: { "@type": "PostalAddress", streetAddress: property.address, addressLocality: property.city },
    telephone: property.contact_phone || undefined,
    url: `/pg/${property.slug}`,
  };

  return (
    <div className="min-h-screen bg-slate-50 text-foreground">
      <header className="border-b border-border bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <div className="font-semibold text-primary">PGPilot</div>
          <a href={`tel:${property.contact_phone || ""}`} className="text-sm text-muted-foreground inline-flex items-center gap-2"><Phone className="h-4 w-4" />{property.contact_phone || "Contact owner"}</a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-8">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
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
                {demo ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3"><div className="text-xs text-amber-700">Listing</div><div className="text-lg font-semibold text-amber-800">Demo</div></div>
                ) : (
                  <div className="rounded-2xl border border-border bg-white px-4 py-3"><div className="text-xs text-muted-foreground">Vacant beds now</div><div className="text-lg font-semibold text-emerald-700">{vacant} available</div></div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Book a visit</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Share your details and the owner will get back to you.</p>
            <EnquiryForm propertyId={property.id} demo={demo} />
          </div>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-border bg-white p-6">
            <h2 className="text-lg font-semibold">Amenities</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {(amenities as string[]).map((a) => <span key={a} className="inline-flex items-center rounded-full bg-secondary px-3 py-1.5 text-sm text-foreground">{a}</span>)}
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
            <a href={property.maps_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-medium hover:bg-secondary">Open in Google Maps</a>
          )}
        </section>
      </main>
    </div>
  );
}
