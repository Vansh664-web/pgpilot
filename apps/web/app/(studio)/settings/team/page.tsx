"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProperty } from "../../property-context";
import { listStaffMembers, createStaffMember } from "@/lib/data";
import type { StaffMember } from "@/lib/types";

export default function TeamSettingsPage() {
  const { propertyId, properties, role, setRole } = useProperty();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [newRole, setNewRole] = useState<"owner"|"warden">("warden");
  const [saving, setSaving] = useState(false);
  const property = properties.find(p=>p.id===propertyId);

  async function load() { if (!propertyId) return; setStaff(await listStaffMembers(propertyId)); }
  useEffect(() => { load(); }, [propertyId]);

  async function add() {
    if (!name.trim() || !propertyId) return;
    setSaving(true);
    try {
      await createStaffMember({ property_id: propertyId, name: name.trim(), phone: phone.trim() || null, role: newRole, pin: null });
      setName(""); setPhone(""); setNewRole("warden");
      await load();
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{property?.name || "Property"}</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Team & access</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage who can access this property and what they can see.</p>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Active access mode (demo)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Switch role to verify UI guards. In production this should be enforced by Supabase Auth + RLS.</p>
          <div className="flex gap-2">
            <button onClick={()=>setRole("owner")} className={`h-9 px-4 rounded-lg text-sm font-medium border ${role==="owner"?"bg-primary text-primary-foreground border-primary":"bg-card border-border"}`}>Owner view</button>
            <button onClick={()=>setRole("warden")} className={`h-9 px-4 rounded-lg text-sm font-medium border ${role==="warden"?"bg-primary text-primary-foreground border-primary":"bg-card border-border"}`}>Warden view</button>
          </div>
          <div className="text-xs text-muted-foreground">
            Warden can: view bed matrix, onboard tenants, enter meter readings, log cash payments, resolve complaints. Warden cannot: see profit/expense analytics or delete financial records.
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Staff members</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {staff.map(s => (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                <div>
                  <div className="text-sm font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{s.phone || "No phone"}</div>
                </div>
                <Badge variant={s.role==="owner"?"low":"medium"} className="capitalize">{s.role}</Badge>
              </div>
            ))}
            {staff.length===0 && <div className="text-sm text-muted-foreground">No staff members yet.</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Add staff member</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {role !== "owner" ? (
              <div className="text-sm text-muted-foreground">Only owners can add staff members.</div>
            ) : (
              <>
                <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Name</div><input value={name} onChange={e=>setName(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" placeholder="Full name" /></label>
                <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Phone</div><input value={phone} onChange={e=>setPhone(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" placeholder="+91..." /></label>
                <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Role</div>
                  <select value={newRole} onChange={e=>setNewRole(e.target.value as any)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm">
                    <option value="warden">Warden / caretaker</option>
                    <option value="owner">Owner</option>
                  </select>
                </label>
                <button onClick={add} disabled={saving || !name.trim()} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Adding..." : "Add member"}</button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
