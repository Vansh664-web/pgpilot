"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Plus, UserRoundCheck } from "lucide-react";
import { visitors as seed, type Visitor } from "@/lib/ops-demo";
import { cn } from "@/lib/utils";

export default function PortalVisitorsPage() {
  const [list, setList] = useState<Visitor[]>(seed.filter((v) => ["Rahul Sharma", "Amit Verma"].includes(v.tenant) || v.status === "pending"));
  const [form, setForm] = useState({ name: "", phone: "", purpose: "Family visit", date: "2026-12-12" });
  const [message, setMessage] = useState<string | null>(null);

  function preApprove() {
    if (!form.name.trim()) return;
    setList((l) => [{ id: `v-${Date.now()}`, name: form.name.trim(), phone: form.phone.trim() || "—", tenant: "You", room: "101", purpose: `${form.purpose} · ${form.date}`, inAt: null, outAt: null, status: "pending" }, ...l]);
    setMessage(`Gate pass created for ${form.name.trim()} on ${form.date}. Share the code with them.`);
    setForm({ name: "", phone: "", purpose: "Family visit", date: "2026-12-12" });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Visitors</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pre-approve guests so the gate lets them in without calling you.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="text-sm font-semibold inline-flex items-center gap-1.5"><Plus className="h-4 w-4 text-primary" /> New gate pass</div>
        <div className="grid grid-cols-2 gap-2">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Visitor name" className="col-span-2 h-10 rounded-xl border border-border bg-background px-3 text-sm" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
          <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="col-span-2 h-10 rounded-xl border border-border bg-background px-3 text-sm">
            <option>Family visit</option><option>Friend</option><option>Delivery</option><option>Cab / pickup</option><option>Other</option>
          </select>
        </div>
        <button onClick={preApprove} disabled={!form.name.trim()} className="h-10 w-full rounded-xl bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50">Create gate pass</button>
        {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</p>}
      </div>

      <div className="space-y-2.5">
        <div className="text-sm font-medium text-muted-foreground">Your visitor history</div>
        {list.map((v) => (
          <div key={v.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
            <div className="min-w-0">
              <div className="text-sm font-medium">{v.name}</div>
              <div className="text-xs text-muted-foreground">{v.purpose} · {v.inAt ? `In ${v.inAt}` : "Not arrived"}{v.outAt ? ` · Out ${v.outAt}` : ""}</div>
            </div>
            <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium", v.status === "inside" ? "bg-emerald-50 text-emerald-700" : v.status === "pending" ? "bg-amber-50 text-amber-700" : "bg-secondary text-muted-foreground")}>
              {v.status === "inside" ? <UserRoundCheck className="h-3 w-3" /> : v.status === "pending" ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
              {v.status === "inside" ? "Inside" : v.status === "pending" ? "Pending" : "Exited"}
            </span>
          </div>
        ))}
        {list.length === 0 && <div className="rounded-2xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">No visitors yet.</div>}
      </div>
    </div>
  );
}
