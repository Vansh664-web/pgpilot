"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProperty } from "../property-context";
import { getDashboardData, listMeterReadings, upsertMeterReading, applyMeterToRent } from "@/lib/data";
import type { Room, Bed, Tenant, MeterReading } from "@/lib/types";
import { inr } from "@/lib/format";

type RowState = { previous: string; current: string; rate: string };

export default function UtilitiesPage() {
  const { propertyId, properties, role } = useProperty();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [readings, setReadings] = useState<MeterReading[]>([]);
  const [month, setMonth] = useState("2026-12-01");
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const property = properties.find(p => p.id === propertyId);

  async function load() {
    if (!propertyId) return;
    const [d, r] = await Promise.all([getDashboardData(propertyId), listMeterReadings(propertyId, month)]);
    setRooms(d.rooms); setBeds(d.beds); setTenants(d.tenants); setReadings(r);
    setRows(prev => {
      const next = { ...prev };
      for (const room of d.rooms) {
        const existing = r.find(x => x.room_id === room.id);
        next[room.id] = {
          previous: existing ? String(existing.previous_reading) : (next[room.id]?.previous ?? "0"),
          current: existing ? String(existing.current_reading) : (next[room.id]?.current ?? "0"),
          rate: existing ? String(existing.rate_per_unit) : (next[room.id]?.rate ?? "8"),
        };
      }
      return next;
    });
  }
  useEffect(() => { load(); }, [propertyId, month]);

  const activeTenantsByRoom = useMemo(() => {
    const map = new Map<string, Tenant[]>();
    for (const room of rooms) {
      const roomBedIds = new Set(beds.filter(b => b.room_id === room.id).map(b => b.id));
      map.set(room.id, tenants.filter(t => t.bed_id && roomBedIds.has(t.bed_id) && t.status !== "past"));
    }
    return map;
  }, [rooms, beds, tenants]);

  function calc(roomId: string) {
    const row = rows[roomId] || { previous: "0", current: "0", rate: "8" };
    const prev = Number(row.previous || 0);
    const curr = Number(row.current || 0);
    const rate = Number(row.rate || 0);
    const units = Math.max(curr - prev, 0);
    const total = units * rate;
    const split = Math.max((activeTenantsByRoom.get(roomId) || []).length, 1);
    const perTenant = total / split;
    return { prev, curr, rate, units, total, split, perTenant };
  }

  async function saveReading(roomId: string) {
    setSaving(roomId); setMsg(null);
    try {
      const c = calc(roomId);
      await upsertMeterReading({
        property_id: propertyId, room_id: roomId, month,
        previous_reading: c.prev, current_reading: c.curr, rate_per_unit: c.rate,
        units: c.units, total_amount: c.total, split_count: c.split, per_tenant_amount: c.perTenant,
        applied_to_rent: false,
      });
      await load();
      setMsg("Meter reading saved.");
    } catch (e: any) { setMsg(e.message || "Failed to save reading"); }
    finally { setSaving(null); }
  }

  async function addToRent(roomId: string) {
    const room = rooms.find(r => r.id === roomId);
    const c = calc(roomId);
    if (!room) return;
    if (c.curr < c.prev) { setMsg("Current reading must be greater than previous reading."); return; }
    setSaving(roomId); setMsg(null);
    try {
      await upsertMeterReading({
        property_id: propertyId, room_id: roomId, month,
        previous_reading: c.prev, current_reading: c.curr, rate_per_unit: c.rate,
        units: c.units, total_amount: c.total, split_count: c.split, per_tenant_amount: c.perTenant,
        applied_to_rent: true,
      });
      const res = await applyMeterToRent(propertyId, month, roomId, c.perTenant, c.units);
      await load();
      setMsg(`Electricity added to rent for ${res.updated} tenant(s) in ${room.name}: ${inr(c.perTenant)} each.`);
    } catch (e: any) { setMsg(e.message || "Failed to apply to rent"); }
    finally { setSaving(null); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">{property?.name || "Property"}</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Electricity & utilities</h1>
          <p className="text-sm text-muted-foreground mt-1">Enter meter readings per room and split the bill across active tenants.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground">Month</label>
          <input type="month" value={month.slice(0,7)} onChange={e=>setMonth(e.target.value + "-01")} className="h-9 rounded-lg border border-border bg-card px-3 text-sm" />
        </div>
      </div>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}

      <div className="space-y-4">
        {rooms.map(room => {
          const row = rows[room.id] || { previous: "0", current: "0", rate: "8" };
          const c = calc(room.id);
          const occupants = activeTenantsByRoom.get(room.id) || [];
          const existing = readings.find(r => r.room_id === room.id);
          return (
            <Card key={room.id}>
              <CardHeader className="pb-3 flex-row items-start justify-between gap-4 space-y-0 flex-wrap">
                <div>
                  <CardTitle className="text-base">{room.name}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">{occupants.length} active tenant(s) · split equally</p>
                </div>
                <div className="flex items-center gap-2">
                  {existing?.applied_to_rent && <Badge variant="low">Added to rent</Badge>}
                  <Badge variant="secondary">{c.units} units</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <Field label="Previous reading">
                    <input type="number" value={row.previous} onChange={e=>setRows(p=>({...p,[room.id]:{...row, previous:e.target.value}}))} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                  </Field>
                  <Field label="Current reading">
                    <input type="number" value={row.current} onChange={e=>setRows(p=>({...p,[room.id]:{...row, current:e.target.value}}))} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                  </Field>
                  <Field label="Rate (₹/unit)">
                    <input type="number" value={row.rate} onChange={e=>setRows(p=>({...p,[room.id]:{...row, rate:e.target.value}}))} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                  </Field>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <div className="text-xs text-muted-foreground">Total bill</div>
                    <div className="mt-1 text-lg font-semibold">{inr(c.total)}</div>
                    <div className="text-[11px] text-muted-foreground">{c.units} units × ₹{c.rate}</div>
                  </div>
                  <div className="rounded-xl bg-primary/5 p-3 border border-primary/10">
                    <div className="text-xs text-muted-foreground">Per tenant</div>
                    <div className="mt-1 text-lg font-semibold text-primary">{inr(c.perTenant)}</div>
                    <div className="text-[11px] text-muted-foreground">Split among {c.split}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="text-xs text-muted-foreground">
                    {occupants.length ? `Will split across: ${occupants.map(t=>t.full_name.split(' ')[0]).join(', ')}` : "No active tenants in this room."}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={()=>saveReading(room.id)} disabled={saving===room.id} className="h-9 px-4 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary disabled:opacity-50">Save reading</button>
                    <button onClick={()=>addToRent(room.id)} disabled={saving===room.id || occupants.length===0 || c.units<=0} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-95 disabled:opacity-50">
                      {saving===room.id ? "Saving..." : "Add to monthly rent"}
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {rooms.length === 0 && <Card><CardContent className="p-8 text-sm text-muted-foreground">No rooms found.</CardContent></Card>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><div className="text-xs text-muted-foreground mb-1.5">{label}</div>{children}</label>;
}
