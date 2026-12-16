import type { Visitor, VisitorLog } from "@/lib/types";
"use client";

import { useEffect, useState } from "react";
import { LogOut, Plus, ShieldCheck, UserRoundCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listVisitors, createVisitor, listVisitorLogs, createVisitorLog, updateVisitorLog } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Filter = "all" | "inside" | "pending" | "exited";

export default function VisitorsPage() {
  const { propertyId, properties } = useProperty();
  const property = properties.find((p) => p.id === propertyId);
  const [list, setList] = useState<Visitor[]>([]);
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [form, setForm] = useState({ name: "", phone: "", tenant: "", room: "", purpose: "Family visit" });
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    if (!propertyId) return;
    const [v, l] = await Promise.all([listVisitors(propertyId), listVisitorLogs(propertyId)]);
    setList(v);
    setLogs(l);
  }
  useEffect(() => { load(); }, [propertyId]);

  const inside = logs.filter((v) => v.exited_at === null).length;
  const pending = logs.filter(v => !v.entered_at).length;
  const exited = logs.filter((v) => v.exited_at !== null).length;

  const visible = filter === "all" ? logs : logs.filter((v) => {
    if (filter === "inside") return v.exited_at === null;
    if (filter === "exited") return v.exited_at !== null;
    return true;
  });

  async function addVisitor() {
    if (!form.name.trim() || !propertyId) return;
    setMessage("Saving...");
    try {
      const visitor = await createVisitor({ property_id: propertyId, organization_id: property?.organization_id || null, name: form.name.trim(), phone: form.phone.trim() || null });
      await createVisitorLog({ property_id: propertyId, organization_id: property?.organization_id || null, visitor_id: visitor.id, entered_at: new Date().toISOString(), purpose: form.purpose, exited_at: null });
      setForm({ name: "", phone: "", tenant: "", room: "", purpose: "Family visit" });
      setMessage(`Entry request logged for ${visitor.name}.`);
      await load();
    } catch (e: any) {
      setMessage(e.message || "Failed to log visitor");
    }
  }

  async function approve(visitorId: string) {
    try {
      const now = new Date().toISOString();
      await createVisitorLog({ property_id: propertyId!, organization_id: property?.organization_id || null, visitor_id: visitorId, entered_at: now, purpose: "Approved entry", exited_at: null });
      setMessage("Visitor approved and marked inside the property.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to approve"); }
  }

  async function exit(logId: string) {
    try {
      await updateVisitorLog(logId, { exited_at: new Date().toISOString() });
      setMessage("Visitor checked out.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to check out"); }
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: logs.length },
    { id: "inside", label: "Inside", count: inside },
    { id: "pending", label: "Awaiting approval", count: pending },
    { id: "exited", label: "Exited", count: exited },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Gate register</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Visitors</h1>
        <p className="text-sm text-muted-foreground mt-1">Log every entry, approve visitors at the gate and keep a night-safe record of who is inside.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Currently inside</div><div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 grid place-items-center"><UserRoundCheck className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inside}</div><div className="mt-1.5 text-xs text-emerald-700">Live gate count</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Awaiting approval</div><div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center"><ShieldCheck className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{pending}</div><div className="mt-1.5 text-xs text-amber-700">Approve at the gate</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Exited today</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><LogOut className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{exited}</div><div className="mt-1.5 text-xs text-muted-foreground">All visits closed</div></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Gate register</CardTitle>
            <p className="text-sm text-muted-foreground">Approve pending entries and check visitors out when they leave.</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {filters.map((f) => (
                <button key={f.id} onClick={() => setFilter(f.id)} className={cn("h-8 rounded-lg border px-3 text-xs font-medium inline-flex items-center gap-1.5", filter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                  {f.label}
                  <span className={cn("rounded px-1", filter === f.id ? "bg-white/20" : "bg-secondary")}>{f.count}</span>
                </button>
              ))}
            </div>
            {message && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</div>}
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Visitor</th>
                    <th className="py-2 pr-3 font-medium">Purpose</th>
                    <th className="py-2 pr-3 font-medium">In</th>
                    <th className="py-2 pr-3 font-medium">Out</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((v) => {
                    const visitor = list.find(x => x.id === v.visitor_id);
                    return (
                      <tr key={v.id} className="border-b last:border-0">
                        <td className="py-3 pr-3"><div className="font-medium">{visitor?.name || "Unknown"}</div><div className="text-xs text-muted-foreground">{visitor?.phone || "—"}</div></td>
                        <td className="py-3 pr-3">{v.purpose || "—"}</td>
                        <td className="py-3 pr-3">{v.entered_at ? new Date(v.entered_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }) : "—"}</td>
                        <td className="py-3 pr-3">{v.exited_at ? new Date(v.exited_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }) : "—"}</td>
                        <td className="py-3 pr-3"><VisitorBadge status={v.exited_at ? "exited" : "inside"} /></td>
                        <td className="py-3">
                          {v.exited_at === null ? (
                            <button onClick={() => exit(v.id)} className="h-8 px-3 rounded-lg border border-border text-xs font-medium">Mark exit</button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Closed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">No visitors in this view.</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Log a visitor</CardTitle>
            <p className="text-sm text-muted-foreground">Entries stay pending until approved at the gate.</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <Field label="Visitor name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            <Field label="Phone"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            <Field label="Purpose"><select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option>Family visit</option><option>Friend</option><option>Delivery</option><option>Medical visit</option><option>Other</option></select></Field>
            <button onClick={addVisitor} disabled={!form.name.trim()} className="h-10 w-full rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"><Plus className="h-4 w-4" /> Log visitor</button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function VisitorBadge({ status }: { status: "inside" | "exited" }) {
  if (status === "inside") return <Badge variant="low">Inside</Badge>;
  return <Badge variant="secondary">Exited</Badge>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
