"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProperty } from "../property-context";
import { getDashboardData, getMealPreferences, updateProperty, getPropertyMeta } from "@/lib/data";
import type { Tenant, Property } from "@/lib/types";

export default function MessPage() {
  const { propertyId, properties, role } = useProperty();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [counts, setCounts] = useState({ breakfast: 0, lunch: 0, dinner: 0 });
  const [property, setProperty] = useState<Property | null>(null);
  const [saving, setSaving] = useState(false);
  const today = "2026-12-11";

  async function load() {
    if (!propertyId) return;
    const [d, prefs, prop] = await Promise.all([getDashboardData(propertyId), getMealPreferences(propertyId, today), getPropertyMeta(propertyId)]);
    const active = d.tenants.filter(t=>t.status !== 'past');
    setTenants(active);
    setProperty(prop);
    // default is eating unless explicitly skipped
    let breakfast = 0, lunch = 0, dinner = 0;
    for (const t of active) {
      const p = prefs.find(x=>x.tenant_id===t.id);
      if (p ? p.breakfast : true) breakfast++;
      if (p ? p.lunch : true) lunch++;
      if (p ? p.dinner : true) dinner++;
    }
    setCounts({ breakfast, lunch, dinner });
  }
  useEffect(() => { load(); }, [propertyId]);

  async function saveCutoffs() {
    if (!property || role !== 'owner') return;
    setSaving(true);
    try { await updateProperty(property.id, { breakfast_cutoff: property.breakfast_cutoff, lunch_cutoff: property.lunch_cutoff, dinner_cutoff: property.dinner_cutoff } as any); await load(); }
    finally { setSaving(false); }
  }

  const propName = property?.name || properties.find(p=>p.id===propertyId)?.name;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{propName}</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Mess & meals</h1>
        <p className="text-sm text-muted-foreground mt-1">Live plate counts for today. Tenants can skip before cut-off.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <CountCard label="Breakfast" value={counts.breakfast} total={tenants.length} cutoff={property?.breakfast_cutoff || "09:00"} />
        <CountCard label="Lunch" value={counts.lunch} total={tenants.length} cutoff={property?.lunch_cutoff || "13:00"} />
        <CountCard label="Dinner" value={counts.dinner} total={tenants.length} cutoff={property?.dinner_cutoff || "16:00"} />
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Meal cut-off times</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(["breakfast_cutoff","lunch_cutoff","dinner_cutoff"] as const).map(key => (
              <label key={key} className="block">
                <div className="text-xs text-muted-foreground mb-1.5 capitalize">{key.replace('_cutoff','')} cutoff</div>
                <input type="time" value={(property as any)?.[key]?.slice(0,5) || ""} onChange={e=>setProperty(p=>p?{...p,[key]:e.target.value}:p)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" disabled={role!=="owner"} />
              </label>
            ))}
          </div>
          {role === "owner" ? <button onClick={saveCutoffs} disabled={saving} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Saving..." : "Save cut-off times"}</button> : <div className="text-sm text-muted-foreground">Only owner can change cut-off times.</div>}
        </CardContent>
      </Card>
    </div>
  );
}

function CountCard({ label, value, total, cutoff }: { label: string; value: number; total: number; cutoff: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-2 text-2xl font-semibold">{value} <span className="text-base font-normal text-muted-foreground">/ {total} plates</span></div>
        <div className="mt-1.5 text-xs text-muted-foreground">Cut-off {cutoff.slice(0,5)}</div>
      </CardContent>
    </Card>
  );
}
