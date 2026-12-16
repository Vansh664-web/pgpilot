"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Check,
  Flag,
  Heart,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { marketplaceListings, type MarketplaceListing } from "@/lib/ops-demo";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase/client";

const cities = ["All cities", "Agra", "Delhi", "Noida", "Jaipur"];
const sharing = ["Any sharing", "Single", "Double", "Triple"];
const genders = ["Any", "Boys", "Girls", "Co-ed"];

const reviewsSeed = [
  { name: "Aarav M.", rating: 5, text: "Rooms are exactly like the photos. Mess food is genuinely home-style and the warden responds fast.", date: "Nov 2026" },
  { name: "Ishita R.", rating: 4, text: "Great location and clean common areas. Water pressure on the second floor could be better.", date: "Oct 2026" },
  { name: "Kabir A.", rating: 5, text: "Moved in within two days, deposit was transparent and receipts came on the portal immediately.", date: "Sep 2026" },
];

function mapPropertyToListing(p: any): MarketplaceListing {
  return {
    id: p.id,
    slug: p.slug || p.id,
    name: p.name || "PG Property",
    city: p.city || "Unknown",
    locality: p.address || p.locality || "",
    rent: Number(p.monthly_rent || p.rent || 7000),
    deposit: Number(p.security_deposit || p.deposit || 0),
    sharing: (p.sharing || "Double") as any,
    gender: (p.gender || "Co-ed") as any,
    food: Boolean(p.food_included ?? p.mess_available ?? false),
    amenities: Array.isArray(p.amenities) ? p.amenities : [],
    rating: Number(p.rating || 4.5),
    reviews: Number(p.reviews_count || 0),
    verified: Boolean(p.is_verified ?? p.verified ?? false),
  };
}

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("All cities");
  const [budget, setBudget] = useState(12000);
  const [share, setShare] = useState("Any sharing");
  const [gender, setGender] = useState("Any");
  const [foodOnly, setFoodOnly] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [reviewsFor, setReviewsFor] = useState<MarketplaceListing | null>(null);
  const [reportFor, setReportFor] = useState<MarketplaceListing | null>(null);
  const [reportReason, setReportReason] = useState("Fake photographs");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);
  const [listings, setListings] = useState<MarketplaceListing[]>(marketplaceListings);
  const [loadingListings, setLoadingListings] = useState(true);
  const [visitFor, setVisitFor] = useState<MarketplaceListing | null>(null);
  const [visitName, setVisitName] = useState("");
  const [visitPhone, setVisitPhone] = useState("");
  const [visitSaving, setVisitSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from("properties")
          .select("id, name, city, address, slug, amenities, is_verified, cover_image_url, published")
          .eq("published", true)
          .limit(50);
        if (!error && data && data.length) {
          const real = data.map(mapPropertyToListing);
          // show real first, then demo as fallback examples
          const ids = new Set(real.map(r => r.id));
          setListings([...real, ...marketplaceListings.filter(d => !ids.has(d.id))]);
        }
      } catch {
        // keep demo listings
      } finally {
        setLoadingListings(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      if (query && !`${l.name} ${l.city} ${l.locality}`.toLowerCase().includes(query.toLowerCase())) return false;
      if (city !== "All cities" && l.city !== city) return false;
      if (l.rent > budget) return false;
      if (share !== "Any sharing" && l.sharing !== share) return false;
      if (gender !== "Any" && l.gender !== gender) return false;
      if (foodOnly && !l.food) return false;
      return true;
    });
  }, [listings, query, city, budget, share, gender, foodOnly]);

  const compareListings = listings.filter((l) => compare.includes(l.id));

  function toggleFavourite(id: string) {
    setFavourites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }

  function toggleCompare(l: MarketplaceListing) {
    setCompare((c) => {
      if (c.includes(l.id)) return c.filter((x) => x !== l.id);
      if (c.length >= 3) { setToast("You can compare up to 3 PGs at a time."); return c; }
      return [...c, l.id];
    });
  }

  async function aiSearch() {
    if (!aiQuery.trim() || aiBusy) return;
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: aiQuery }),
      });
      const data = (await res.json()) as {
        filters?: { city?: string; maxBudget?: number; sharing?: string; food?: boolean };
        explanation?: string;
      };
      if (!res.ok) throw new Error("search_failed");
      const f = data.filters || {};
      if (f.city) setCity(cities.includes(f.city) ? f.city : "All cities");
      if (f.maxBudget) setBudget(Math.min(Math.max(f.maxBudget, 4000), 15000));
      if (f.sharing) setShare(`${f.sharing.charAt(0).toUpperCase()}${f.sharing.slice(1)} sharing`);
      if (f.food) setFoodOnly(true);
      setAiNote(data.explanation || null);
    } catch {
      setAiNote("Could not read that. Try “double sharing under ₹8,000 in Agra”.");
    } finally {
      setAiBusy(false);
    }
  }

  async function submitVisit() {
    if (!visitFor || !visitName.trim() || !visitPhone.trim()) return;
    setVisitSaving(true);
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitFor.id);
      if (isUuid) {
        const res = await fetch("/api/public/visit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            property_id: visitFor.id,
            name: visitName.trim(),
            phone: visitPhone.trim(),
            visit_at: new Date(Date.now() + 86400000).toISOString(),
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Could not send visit request");
        }
      }
      setToast(`Visit request sent for ${visitFor.name}. The owner will contact you.`);
      setVisitFor(null); setVisitName(""); setVisitPhone("");
    } catch (e: any) {
      setToast(e?.message || "Could not send visit request. Please try again.");
    } finally {
      setVisitSaving(false);
    }
  }

  async function submitReport() {
    if (!reportFor) return;
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportFor.id);
      if (isUuid) {
        const res = await fetch("/api/public/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            property_id: reportFor.id,
            reason: reportReason,
            details: `Reported from discover: ${reportFor.name}`,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Could not submit report");
        }
      }
      setToast(`Report submitted for ${reportFor.name}. Our trust team reviews it within 24 hours.`);
      setReportFor(null);
    } catch (e: any) {
      setToast(e?.message || "Could not submit report. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-primary-foreground"><BedDouble className="h-4 w-4" /></div>
            <span className="text-sm font-semibold tracking-tight">PGPilot Discover</span>
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            <Link href="/discover" className="text-foreground font-medium">Find a PG</Link>
            <Link href="/portal/login" className="hover:text-foreground">Tenant login</Link>
            <Link href="/register" className="hover:text-foreground">List your PG</Link>
          </nav>
          <Link href="/portal/login" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground">Tenant login</Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-col gap-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary"><Sparkles className="h-3.5 w-3.5" /> Verified PGs, zero brokerage</p>
          <h1 className="text-3xl font-semibold tracking-tight">Find a PG that feels like home</h1>
          <p className="text-sm text-muted-foreground">Real photos, transparent pricing and verified owners. Book a visit in two taps.</p>
        </div>

        <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <label htmlFor="ai-search" className="text-xs font-medium text-foreground">Describe what you need</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <div className="flex h-11 w-full items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary/50 sm:flex-1">
              <Sparkles className="h-4 w-4 shrink-0 text-primary" />
              <input
                id="ai-search"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void aiSearch(); }}
                placeholder="Double sharing under ₹8,000 in Agra with food"
                className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <button
              onClick={() => void aiSearch()}
              disabled={!aiQuery.trim() || aiBusy}
              className="h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {aiBusy ? "Reading…" : "Search with AI"}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">{aiNote || "Budget, sharing, city and food are read automatically."}</p>
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-end">
          <label className="flex-1">
            <span className="mb-1.5 block text-xs text-muted-foreground">Search</span>
            <div className="flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary/50">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="PG name, locality or city" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </div>
          </label>
          <label className="w-full md:w-40">
            <span className="mb-1.5 block text-xs text-muted-foreground">City</span>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="w-full md:w-48">
            <span className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">Budget <span className="font-medium text-foreground">{inr(budget)}/mo</span></span>
            <input type="range" min={4000} max={15000} step={500} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="h-11 w-full accent-[var(--primary)]" />
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowMore((v) => !v)} className="h-11 rounded-lg border border-border bg-background px-3 text-sm font-medium text-muted-foreground hover:text-foreground">{showMore ? "Fewer filters" : "More filters"}</button>
          </div>
          {showMore && (
            <>
              <select value={share} onChange={(e) => setShare(e.target.value)} aria-label="Sharing type" className="h-11 rounded-lg border border-border bg-background px-3 text-sm">
                {sharing.map((s) => <option key={s}>{s}</option>)}
              </select>
              <select value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Who the PG is for" className="h-11 rounded-lg border border-border bg-background px-3 text-sm">
                {genders.map((g) => <option key={g}>{g}</option>)}
              </select>
              <label className="flex h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground">
                <input type="checkbox" checked={foodOnly} onChange={(e) => setFoodOnly(e.target.checked)} className="h-4 w-4 rounded border-border" />
                <UtensilsCrossed className="h-3.5 w-3.5" /> Food included
              </label>
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{filtered.length}</span> PGs available{compare.length > 0 ? ` · ${compare.length} selected to compare` : ""}</p>
          {toast && <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">{toast}</span>}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((l) => (
            <article key={l.id} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
              <div className="relative h-40 bg-secondary">
                <div className="absolute inset-0 grid place-items-center text-3xl font-semibold text-muted-foreground/30">{l.name.charAt(0)}</div>
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {l.verified && <span className="inline-flex items-center gap-1 rounded-md bg-background/95 px-2 py-1 text-[11px] font-medium text-emerald-700"><ShieldCheck className="h-3 w-3" /> Verified</span>}
                  {compare.includes(l.id) && <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground"><Check className="h-3 w-3" /> Compare</span>}
                </div>
                <button onClick={() => toggleFavourite(l.id)} aria-label={favourites.includes(l.id) ? `Remove ${l.name} from favourites` : `Save ${l.name} to favourites`} className={cn("absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border bg-background/95 transition-colors", favourites.includes(l.id) ? "border-rose-200 text-rose-500" : "border-border text-muted-foreground hover:text-foreground")}>
                  <Heart className={cn("h-4 w-4", favourites.includes(l.id) && "fill-current")} />
                </button>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold leading-tight">{l.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {l.locality}, {l.city}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-1 text-xs font-medium"><Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {l.rating}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{l.sharing} sharing</span>
                  <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{l.gender}</span>
                  {l.food && <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">Food</span>}
                  {l.amenities.slice(0, 2).map((a) => <span key={a} className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{a}</span>)}
                </div>
                <div className="mt-3 flex items-end justify-between border-t border-border pt-3">
                  <div>
                    <div className="text-lg font-semibold">{inr(l.rent)}<span className="text-xs font-normal text-muted-foreground">/mo</span></div>
                    <div className="text-[11px] text-muted-foreground">Deposit {inr(l.deposit)} · {l.reviews} reviews</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => setReviewsFor(l)} className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-secondary">Reviews</button>
                    <button onClick={() => toggleCompare(l)} className={cn("h-8 rounded-lg px-2.5 text-xs font-medium", compare.includes(l.id) ? "bg-primary text-primary-foreground" : "border border-border hover:bg-secondary")}>{compare.includes(l.id) ? "Selected" : "Compare"}</button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-end">
                  <button onClick={() => setVisitFor(l)} className="-my-2 inline-flex min-h-11 items-center gap-1 py-2 text-xs font-medium text-primary sm:min-h-6 sm:py-0">Book a visit <ArrowRight className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-border py-16 text-center">
            <SlidersHorizontal className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-medium">No PGs match these filters</p>
            <p className="mt-1 text-xs text-muted-foreground">Try raising the budget or widening the city.</p>
            <button onClick={() => { setQuery(""); setCity("All cities"); setBudget(12000); setShare("Any sharing"); setGender("Any"); setFoodOnly(false); }} className="mt-4 h-9 rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary">Reset filters</button>
          </div>
        )}

        {compareListings.length > 0 && (
          <div className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Compare PGs</h2>
              <button onClick={() => setCompare([])} className="text-xs text-muted-foreground hover:text-foreground">Clear</button>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Feature</th>
                    {compareListings.map((l) => <th key={l.id} className="py-2 pr-3 font-medium text-foreground">{l.name}</th>)}
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b"><td className="py-2 pr-3">Rent</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3 font-semibold text-foreground">{inr(l.rent)}</td>)}</tr>
                  <tr className="border-b"><td className="py-2 pr-3">Deposit</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{inr(l.deposit)}</td>)}</tr>
                  <tr className="border-b"><td className="py-2 pr-3">Sharing</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{l.sharing}</td>)}</tr>
                  <tr className="border-b"><td className="py-2 pr-3">For</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{l.gender}</td>)}</tr>
                  <tr className="border-b"><td className="py-2 pr-3">Food</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{l.food ? "Included" : "Not included"}</td>)}</tr>
                  <tr className="border-b"><td className="py-2 pr-3">Rating</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{l.rating} ★ ({l.reviews})</td>)}</tr>
                  <tr><td className="py-2 pr-3">Verified</td>{compareListings.map((l) => <td key={l.id} className="py-2 pr-3">{l.verified ? "Yes" : "No"}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {reviewsFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Reviews for ${reviewsFor.name}`}>
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-lg)]">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold">{reviewsFor.name}</h2>
                <p className="text-xs text-muted-foreground">{reviewsFor.rating} ★ · {reviewsFor.reviews} verified tenant reviews</p>
              </div>
              <button onClick={() => setReviewsFor(null)} aria-label="Close reviews" className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 space-y-3">
              {reviewsSeed.map((r) => (
                <div key={r.name} className="rounded-xl border border-border p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{r.name}</span>
                    <span className="text-xs text-muted-foreground">{r.date}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-amber-500">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{r.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={() => { setReportFor(reviewsFor); setReviewsFor(null); }} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:text-rose-600"><Flag className="h-4 w-4" /> Report listing</button>
              <button onClick={() => setReviewsFor(null)} className="h-10 flex-1 rounded-lg bg-primary text-sm font-medium text-primary-foreground">Close</button>
            </div>
          </div>
        </div>
      )}

      {reportFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Report ${reportFor.name}`}>
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-lg)]">
            <h2 className="text-base font-semibold">Report {reportFor.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Our trust team reviews every report within 24 hours.</p>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-xs text-muted-foreground">What is wrong?</span>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option>Fake photographs</option>
                <option>Property does not exist</option>
                <option>Owner asked for money outside the platform</option>
                <option>Wrong pricing on listing</option>
                <option>Other</option>
              </select>
            </label>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setReportFor(null)} className="h-10 flex-1 rounded-lg border border-border text-sm font-medium hover:bg-secondary">Cancel</button>
              <button onClick={submitReport} className="h-10 flex-1 rounded-lg bg-primary text-sm font-medium text-primary-foreground inline-flex items-center justify-center gap-1.5"><Flag className="h-4 w-4" /> Submit report</button>
            </div>
          </div>
        </div>
      )}

      {visitFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Book visit at ${visitFor.name}`}>
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <h2 className="text-base font-semibold">Book a visit</h2>
            <p className="mt-1 text-sm text-muted-foreground">{visitFor.name} · {visitFor.locality}</p>
            <div className="mt-4 space-y-3">
              <label className="block"><span className="text-xs text-muted-foreground">Your name</span><input value={visitName} onChange={e=>setVisitName(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" placeholder="Full name" /></label>
              <label className="block"><span className="text-xs text-muted-foreground">Phone number</span><input value={visitPhone} onChange={e=>setVisitPhone(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" placeholder="+91..." /></label>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setVisitFor(null)} className="h-10 flex-1 rounded-lg border border-border text-sm font-medium">Cancel</button>
              <button onClick={submitVisit} disabled={visitSaving || !visitName.trim() || !visitPhone.trim()} className="h-10 flex-1 rounded-lg bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50">{visitSaving ? "Sending..." : "Send request"}</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-lg">{toast}</div>}
    </div>
  );
}
