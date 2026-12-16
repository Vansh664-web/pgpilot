"use client";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase/client";
import { useProperty } from "../../property-context";

type Row = { floor: string; room_number: string; room_type: string; bed_number: string; monthly_rent: string; security_deposit: string; tenant_name: string; phone: string; join_date: string };
type Parsed = Row & { errors: string[] };

function parseCsv(text: string): Row[] {
  const lines = text.replace(/\r/g, "").split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map(h => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return lines.slice(1).map(line => {
    const cols = line.split(",").map(c => c.trim());
    const obj: any = {};
    headers.forEach((h, i) => obj[h] = cols[i] || "");
    return {
      floor: obj.floor || obj.floor_name || "",
      room_number: obj.room_number || obj.room || "",
      room_type: obj.room_type || "Double",
      bed_number: obj.bed_number || obj.bed || "",
      monthly_rent: obj.monthly_rent || obj.rent || "0",
      security_deposit: obj.security_deposit || obj.deposit || "0",
      tenant_name: obj.tenant_name || obj.name || "",
      phone: obj.phone || obj.phone_number || "",
      join_date: obj.join_date || "",
    } as Row;
  });
}

export default function ImportPage() {
  const { propertyId, properties, role } = useProperty();
  const [rows, setRows] = useState<Parsed[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const property = properties.find(p=>p.id===propertyId);

  function downloadSample() {
    const sample = "floor,room_number,room_type,bed_number,monthly_rent,security_deposit,tenant_name,phone,join_date\nGround Floor,101,Double,A,7500,7500,Rahul Sharma,+91 98765 43210,2026-01-01\nGround Floor,101,Double,B,7500,7500,Amit Verma,+91 91234 56789,2026-02-01\nFirst Floor,201,Single,A,9500,9500,Neha Singh,+91 99887 66554,2026-03-01";
    const blob = new Blob([sample], { type: "text/csv" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "pgpilot-import-template.csv"; a.click(); URL.revokeObjectURL(url);
  }

  async function onFile(file: File) {
    const text = await file.text();
    const parsed = parseCsv(text);
    const seen = new Set<string>();
    const validated = parsed.map(r => {
      const errors: string[] = [];
      const key = `${r.floor}::${r.room_number}::${r.bed_number}`.toLowerCase();
      if (!r.floor || !r.room_number || !r.bed_number) errors.push("Missing floor/room/bed");
      if (seen.has(key)) errors.push("Duplicate bed in file");
      seen.add(key);
      if (r.phone && r.phone.replace(/\D/g,"").length < 10) errors.push("Invalid phone");
      if (r.monthly_rent && isNaN(Number(r.monthly_rent))) errors.push("Invalid rent");
      return { ...r, errors };
    });
    setRows(validated);
    setMsg(null);
  }

  async function importAll() {
    if (!propertyId) { setMsg("Select a property first."); return; }
    if (role !== "owner") { setMsg("Only owners can import."); return; }
    if (rows.some(r => r.errors.length)) { setMsg("Fix validation errors before importing."); return; }
    setImporting(true); setMsg(null);
    try {
      // Plan guard (starter): 1 property, 15 beds
      const { data: { user } } = await supabase.auth.getUser();
      const subQ = user
        ? await supabase.from("subscriptions").select("plan_id").or(`owner_key.eq.${user.id},owner_profile_id.eq.${user.id}`).maybeSingle()
        : { data: null as any };
      const planId = (subQ.data as any)?.plan_id || "starter";
      const { count: existingBeds } = await supabase.from("beds").select("id", { count: "exact", head: true }).eq("property_id", propertyId);
      if (planId === "starter" && (existingBeds || 0) + rows.length > 15) {
        setMsg("Starter plan allows up to 15 beds. Upgrade to Pro to import more beds.");
        return;
      }

      const floorNames = Array.from(new Set(rows.map(r => r.floor)));
      const floorIdByName = new Map<string, string>();
      for (let i = 0; i < floorNames.length; i++) {
        const name = floorNames[i];
        const { data: existing } = await supabase.from("floors").select("id").eq("property_id", propertyId).eq("name", name).maybeSingle();
        if (existing?.id) { floorIdByName.set(name, existing.id); continue; }
        const { data: created, error } = await supabase.from("floors").insert({ property_id: propertyId, name, sort_order: i+1 }).select("id").single();
        if (error) throw error;
        floorIdByName.set(name, created.id);
      }

      const roomKeyToId = new Map<string, string>();
      for (const r of rows) {
        const key = `${r.floor}::${r.room_number}`;
        if (roomKeyToId.has(key)) continue;
        const floorId = floorIdByName.get(r.floor)!;
        const { data: existing } = await supabase.from("rooms").select("id").eq("property_id", propertyId).eq("floor_id", floorId).eq("name", r.room_number).maybeSingle();
        if (existing?.id) { roomKeyToId.set(key, existing.id); continue; }
        const { data: created, error } = await supabase.from("rooms").insert({ property_id: propertyId, floor_id: floorId, name: r.room_number, sharing_type: r.room_type || "Double", monthly_rent: Number(r.monthly_rent||0) }).select("id").single();
        if (error) throw error;
        roomKeyToId.set(key, created.id);
      }

      let imported = 0;
      for (const r of rows) {
        const roomId = roomKeyToId.get(`${r.floor}::${r.room_number}`)!;
        const { data: existingBed } = await supabase.from("beds").select("id").eq("room_id", roomId).eq("label", r.bed_number).maybeSingle();
        let bedId = existingBed?.id;
        if (!bedId) {
          const { data: bed, error } = await supabase.from("beds").insert({ property_id: propertyId, room_id: roomId, label: r.bed_number, status: r.tenant_name ? "occupied" : "vacant" }).select("id").single();
          if (error) throw error;
          bedId = bed.id;
        }
        if (r.tenant_name) {
          const { data: tenant, error: terr } = await supabase.from("tenants").insert({ property_id: propertyId, bed_id: bedId, full_name: r.tenant_name, phone: r.phone || null, monthly_rent: Number(r.monthly_rent||0), security_deposit: Number(r.security_deposit||0), status: "active", kyc_status: "pending", move_in_date: r.join_date || null, rent_due_day: 5 }).select("id").single();
          if (terr) throw terr;
          await supabase.from("beds").update({ status: "occupied" }).eq("id", bedId);
          void tenant;
        }
        imported++;
      }
      setMsg(`Imported ${imported} beds/rows into ${property?.name || "property"}.`);
    } catch (e: any) { setMsg(e.message || "Import failed"); }
    finally { setImporting(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Onboarding</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Bulk CSV import</h1>
        <p className="text-sm text-muted-foreground mt-1">Import rooms and tenants from your existing register in minutes.</p>
      </div>
      {msg && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{msg}</div>}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">1. Download template</CardTitle></CardHeader>
        <CardContent><button onClick={downloadSample} className="h-10 px-4 rounded-lg border border-border text-sm font-medium hover:bg-secondary">Download sample CSV</button></CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">2. Upload CSV</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <input type="file" accept=".csv,text/csv" onChange={e=>{ const f=e.target.files?.[0]; if (f) onFile(f); }} className="text-sm" />
          <p className="text-xs text-muted-foreground">Columns: floor, room_number, room_type, bed_number, monthly_rent, security_deposit, tenant_name, phone, join_date.</p>
        </CardContent>
      </Card>
      {rows.length > 0 && (
        <Card>
          <CardHeader className="pb-3 flex-row items-center justify-between"><CardTitle className="text-base">3. Preview & import ({rows.length} rows)</CardTitle>
            <button onClick={importAll} disabled={importing} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{importing ? "Importing..." : "Import all rooms & tenants"}</button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/30"><tr className="text-left text-muted-foreground"><th className="px-3 py-2">Floor</th><th className="px-3 py-2">Room</th><th className="px-3 py-2">Bed</th><th className="px-3 py-2">Rent</th><th className="px-3 py-2">Tenant</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Validation</th></tr></thead>
                <tbody>
                  {rows.map((r,i)=>(
                    <tr key={i} className="border-b last:border-0">
                      <td className="px-3 py-2">{r.floor}</td><td className="px-3 py-2">{r.room_number}</td><td className="px-3 py-2">{r.bed_number}</td><td className="px-3 py-2">{r.monthly_rent}</td><td className="px-3 py-2">{r.tenant_name || "—"}</td><td className="px-3 py-2">{r.phone || "—"}</td>
                      <td className="px-3 py-2">{r.errors.length ? <span className="text-rose-700">{r.errors.join(", ")}</span> : <span className="text-emerald-700">OK</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
