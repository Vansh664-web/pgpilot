"use client";

import { useMemo, useState } from "react";
import { LogOut, Plus, ShieldCheck, UserRoundCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { visitors as seed, type Visitor } from "@/lib/ops-demo";
import { cn } from "@/lib/utils";

type Filter = "all" | "inside" | "pending" | "exited";

export default function VisitorsPage() {
  const [list, setList] = useState<Visitor[]>(seed);
  const [filter, setFilter] = useState<Filter>("all");
  const [form, setForm] = useState({ name: "", phone: "", tenant: "", room: "", purpose: "Family visit" });
  const [message, setMessage] = useState<string | null>(null);

  const inside = list.filter((v) => v.status === "inside").length;
  const pending = list.filter((v) => v.status === "pending").length;
  const exited = list.filter((v) => v.status === "exited").length;

  const visible = useMemo(() => (filter === "all" ? list : list.filter((v) => v.status === filter)), [list, filter]);

  function addVisitor() {
    if (!form.name.trim() || !form.tenant.trim()) return;
    setList((l) => [
      { id: `v-${Date.now()}`, name: form.name.trim(), phone: form.phone.trim() || "—", tenant: form.tenant.trim(), room: form.room.trim() || "—", purpose: form.purpose, inAt: null, outAt: null, status: "pending" },
      ...l,
    ]);
    setMessage(`Entry request logged for ${form.name.trim()}. Approve it at the gate to mark them inside.`);
    setForm({ name: "", phone: "", tenant: "", room: "", purpose: "Family visit" });
  }

  function approve(id: string) {
    const now = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    setList((l) => l.map((v) => (v.id === id ? { ...v, status: "inside", inAt: now } : v)));
    setMessage("Visitor approved and marked inside the property.");
  }

  function exit(id: string) {
    const now = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    setList((l) => l.map((v) => (v.id === id ? { ...v, status: "exited", outAt: now } : v)));
    setMessage("Visitor checked out.");
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: list.length },
    { id: "inside", label: "Inside", count: inside },
    { id: "pending", label: "Awaiting approval", count: pending },
    { id: "exited", label: "Exited", count: exited },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Sunrise PG · Gate register</p>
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
                    <th className="py-2 pr-3 font-medium">Visiting</th>
                    <th className="py-2 pr-3 font-medium">Purpose</th>
                    <th className="py-2 pr-3 font-medium">In</th>
                    <th className="py-2 pr-3 font-medium">Out</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((v) => (
                    <tr key={v.id} className="border-b last:border-0">
                      <td className="py-3 pr-3"><div className="font-medium">{v.name}</div><div className="text-xs text-muted-foreground">{v.phone}</div></td>
                      <td className="py-3 pr-3">{v.tenant}<div className="text-xs text-muted-foreground">Room {v.room}</div></td>
                      <td className="py-3 pr-3">{v.purpose}</td>
                      <td className="py-3 pr-3">{v.inAt || "—"}</td>
                      <td className="py-3 pr-3">{v.outAt || "—"}</td>
                      <td className="py-3 pr-3"><VisitorBadge status={v.status} /></td>
                      <td className="py-3">
                        {v.status === "pending" && <button onClick={() => approve(v.id)} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium">Approve entry</button>}
                        {v.status === "inside" && <button onClick={() => exit(v.id)} className="h-8 px-3 rounded-lg border border-border text-xs font-medium">Mark exit</button>}
                        {v.status === "exited" && <span className="text-xs text-muted-foreground">Closed</span>}
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-muted-foreground">No visitors in this view.</td></tr>}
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
            <div className="grid grid-cols-2 gap-3">
              <Field label="Visiting tenant"><input value={form.tenant} onChange={(e) => setForm({ ...form, tenant: e.target.value })} placeholder="Tenant" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
              <Field label="Room"><input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="101" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            </div>
            <Field label="Purpose">
              <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option>Family visit</option>
                <option>Friend</option>
                <option>Delivery</option>
                <option>Medical visit</option>
                <option>Other</option>
              </select>
            </Field>
            <button onClick={addVisitor} disabled={!form.name.trim() || !form.tenant.trim()} className="h-10 w-full rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50">
              <Plus className="h-4 w-4" /> Log visitor
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function VisitorBadge({ status }: { status: Visitor["status"] }) {
  if (status === "inside") return <Badge variant="low">Inside</Badge>;
  if (status === "pending") return <Badge variant="medium">Pending</Badge>;
  return <Badge variant="secondary">Exited</Badge>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
