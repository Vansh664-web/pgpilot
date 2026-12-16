"use client";

import { useEffect, useState } from "react";
import { Building2, Image as ImageIcon, IndianRupee, MapPin, Phone, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPropertyMeta, updateProperty } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../../property-context";

export default function PropertyProfilePage() {
  const { propertyId, properties } = useProperty();
  const [form, setForm] = useState<PropertySettings>({
    id: "", name: "", city: "", address: "", description: "", houseRules: "", contactPhone: "", amenities: [], media: [], bedPricing: []
  });
  const [message, setMessage] = useState<string | null>(null);
  const [draftAmenity, setDraftAmenity] = useState("");
  const [saving, setSaving] = useState(false);
  const property = properties.find(p=>p.id===propertyId);

  async function load() {
    if (!propertyId) return;
    const prop = await getPropertyMeta(propertyId);
    setForm({
      id: prop.id,
      name: prop.name,
      city: prop.city,
      address: prop.address || "",
      description: prop.public_description || "",
      houseRules: prop.house_rules || "",
      contactPhone: prop.contact_phone || "",
      amenities: prop.amenities || [],
      media: prop.cover_image_url ? [prop.cover_image_url] : [],
      bedPricing: []
    });
    // Load bed pricing from rooms
    const { data: rooms } = await supabase.from('rooms').select('*').eq('property_id', propertyId);
    if (rooms) {
      setForm(prev => ({
        ...prev,
        bedPricing: rooms.map((r: any) => ({
          room: r.name,
          sharing: r.room_type || r.sharing_type,
          rent: r.monthly_rent,
          deposit: r.security_deposit
        }))
      }));
    }
  }
  useEffect(() => { load(); }, [propertyId]);

  async function save() {
    if (!propertyId) return;
    setSaving(true);
    try {
      await updateProperty(propertyId, {
        name: form.name,
        city: form.city,
        address: form.address,
        public_description: form.description,
        house_rules: form.houseRules,
        contact_phone: form.contactPhone,
        amenities: form.amenities,
        cover_image_url: form.media[0] || null,
        breakfast_cutoff: form.breakfast_cutoff,
        lunch_cutoff: form.lunch_cutoff,
        dinner_cutoff: form.dinner_cutoff,
      } as any);
      setMessage("Property profile saved. Changes are live on the public listing.");
    } catch (e: any) {
      setMessage(e.message || "Failed to save");
    } finally { setSaving(false); }
  }

  function toggleAmenity(a: string) {
    setForm((f) => ({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] }));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">Public listing · Discovery</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Property profile</h1>
          <p className="text-sm text-muted-foreground mt-1">What tenants see on PGPilot Discover. Keep photos, rules and pricing current.</p>
        </div>
        <button onClick={save} disabled={saving} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground inline-flex items-center gap-2"><Save className="h-4 w-4" /> {saving ? "Saving..." : "Save changes"}</button>
      </div>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /> Basics</CardTitle></CardHeader>
            <CardContent className="pt-0 grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Property name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
              <Field label="City"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
              <div className="md:col-span-2"><Field label="Full address"><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field></div>
              <div className="md:col-span-2"><Field label="Public description"><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-sm" /></Field></div>
              <div className="md:col-span-2"><Field label="House rules"><textarea value={form.houseRules} onChange={(e) => setForm({ ...form, houseRules: e.target.value })} rows={2} className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-sm" /></Field></div>
              <Field label="Contact phone"><input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base inline-flex items-center gap-2"><ImageIcon className="h-4 w-4 textprimary" /> Photos</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {form.media.map((src, i) => (
                  <div key={i} className="group relative overflow-hidden rounded-xl border border-border bg-secondary">
                    <img src={src} alt={`Property photo ${i + 1}`} className="h-32 w-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    <div className="absolute inset-0 grid place-items-center text-[11px] text-muted-foreground">Photo {i + 1}</div>
                    <button onClick={() => setForm((f) => ({ ...f, media: f.media.filter((_, idx) => idx !== i) }))} className="absolute right-1.5 top-1.5 h-6 w-6 rounded-md bg-background/90 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100" aria-label={`Remove photo ${i + 1}`}>×</button>
                  </div>
                ))}
                <button onClick={() => setForm((f) => ({ ...f, media: [...f.media, `https://images.example.com/sunrise/new-${f.media.length + 1}.jpg`] }))} className="grid h-32 place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:bg-secondary">+ Add photo</button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base inline-flex items-center gap-2"><IndianRupee className="h-4 w-4 text-primary" /> Bed pricing</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="py-2 pr-3 font-medium">Room</th><th className="py-2 pr-3 font-medium">Sharing</th><th className="py-2 pr-3 font-medium">Monthly rent</th><th className="py-2 font-medium">Deposit</th></tr>
                  </thead>
                  <tbody>
                    {form.bedPricing.map((row) => (
                      <tr key={row.room} className="border-b last:border-0">
                        <td className="py-2.5 pr-3 font-medium">{row.room}</td>
                        <td className="py-2.5 pr-3">{row.sharing}</td>
                        <td className="py-2.5 pr-3">{inr(row.rent)}</td>
                        <td className="py-2.5">{inr(row.deposit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Amenities</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <div className="flex flex-wrap gap-1.5">
                {["Wi-Fi", "AC", "Geyser", "Laundry", "Cleaning", "Parking", "Power backup", "CCTV", "Gym", "Study table", "Attached bathroom", "Balcony"].map((a) => (
                  <button key={a} onClick={() => toggleAmenity(a)} className={cn("h-8 rounded-lg border px-2.5 text-xs font-medium", form.amenities.includes(a) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{a}</button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input value={draftAmenity} onChange={(e) => setDraftAmenity(e.target.value)} placeholder="Add custom amenity" className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-xs" />
                <button onClick={() => { if (draftAmenity.trim()) { toggleAmenity(draftAmenity.trim()); setDraftAmenity(""); } }} className="h-9 rounded-lg border border-border px-3 text-xs font-medium">Add</button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Listing preview</CardTitle></CardHeader>
            <CardContent className="pt-0 space-y-2 text-sm">
              <div className="text-base font-semibold">{form.name}</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" /> {form.city}</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Phone className="h-3.5 w-3.5" /> {form.contactPhone}</div>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {form.amenities.slice(0, 5).map((a) => <Badge key={a} variant="secondary" size="sm">{a}</Badge>)}
                {form.amenities.length > 5 && <Badge variant="secondary" size="sm">+{form.amenities.length - 5}</Badge>}
              </div>
              <p className="pt-2 text-xs leading-relaxed text-muted-foreground">{form.description}</p>
              <div className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">Starting at {inr(Math.min(...form.bedPricing.map((b) => b.rent))) || 0}/mo</div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}

type PropertySettings = {
  id: string;
  name: string;
  city: string;
  address: string;
  description: string;
  houseRules: string;
  contactPhone: string;
  amenities: string[];
  media: string[];
  bedPricing: { room: string; sharing: string; rent: number; deposit: number }[];
  breakfast_cutoff?: string;
  lunch_cutoff?: string;
  dinner_cutoff?: string;
};
