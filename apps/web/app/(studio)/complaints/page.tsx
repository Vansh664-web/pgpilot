"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProperty } from "../property-context";
import { getDashboardData, listComplaints, createComplaint, updateComplaint } from "@/lib/data";
import type { Ticket, Room, Bed } from "@/lib/types";
import { shortDate } from "@/lib/format";

const categories = ["Wi-Fi", "Plumbing", "Electrical", "Housekeeping", "Food", "Other"];

export default function ComplaintsPage() {
  const { propertyId, properties, role } = useProperty();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [filter, setFilter] = useState<"all"|"open"|"in_progress"|"resolved">("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", category: "Plumbing", room_id: "", priority: "medium" as "low"|"medium"|"high", assigned_to: "", notes: "" });
  const property = properties.find(p=>p.id===propertyId);

  async function load() { if (!propertyId) return; const [d, t] = await Promise.all([getDashboardData(propertyId), listComplaints(propertyId)]); setRooms(d.rooms); setBeds(d.beds); setTickets(t); }
  useEffect(() => { load(); }, [propertyId]);

  async function addTicket() {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await createComplaint({
        property_id: propertyId, title: form.title.trim(), category: form.category,
        room_id: form.room_id || null, priority: form.priority, status: "open",
        assigned_to: form.assigned_to || null, notes: form.notes || null,
      });
      setForm({ title: "", category: "Plumbing", room_id: "", priority: "medium", assigned_to: "", notes: "" });
      setShowForm(false);
      await load();
    } finally { setSaving(false); }
  }

  async function setStatus(t: Ticket, status: Ticket["status"]) {
    await updateComplaint(t.id, { status, resolved_at: status === "resolved" ? new Date().toISOString() : null });
    await load();
  }

  const filtered = tickets.filter(t => filter === "all" || t.status === filter);
  const counts = { open: tickets.filter(t=>t.status==="open").length, in_progress: tickets.filter(t=>t.status==="in_progress").length, resolved: tickets.filter(t=>t.status==="resolved").length };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">{property?.name || "Property"}</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Complaints & maintenance</h1>
        </div>
        <button onClick={()=>setShowForm(v=>!v)} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium">{showForm ? "Close" : "Log complaint"}</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Open</div><div className="mt-2 text-2xl font-semibold text-rose-700">{counts.open}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">In progress</div><div className="mt-2 text-2xl font-semibold text-amber-700">{counts.in_progress}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Resolved</div><div className="mt-2 text-2xl font-semibold text-emerald-700">{counts.resolved}</div></CardContent></Card>
      </div>

      {showForm && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Log a complaint</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block md:col-span-2"><div className="text-xs text-muted-foreground mb-1.5">Issue</div><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Geyser not heating in Room 102" className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" /></label>
            <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Category</div>
              <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm">{categories.map(c=><option key={c} value={c}>{c}</option>)}</select>
            </label>
            <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Room</div>
              <select value={form.room_id} onChange={e=>setForm({...form,room_id:e.target.value})} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"><option value="">Select room</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
            </label>
            <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Priority</div>
              <select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value as any})} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
            </label>
            <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Assign to</div><input value={form.assigned_to} onChange={e=>setForm({...form,assigned_to:e.target.value})} placeholder="Plumber / Ramesh (Caretaker)" className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" /></label>
            <div className="md:col-span-2 flex justify-end"><button onClick={addTicket} disabled={saving || !form.title.trim()} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving?"Saving...":"Save complaint"}</button></div>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2 flex-wrap">
        {(["all","open","in_progress","resolved"] as const).map(s => (
          <button key={s} onClick={()=>setFilter(s)} className={`h-8 px-3 rounded-lg text-xs font-medium border ${filter===s ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
            {s === "all" ? "All" : s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase()+s.slice(1)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map(t => {
          const room = rooms.find(r=>r.id===t.room_id);
          return (
            <Card key={t.id}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{t.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">{room?.name || "General"} · {t.category || "Other"}</div>
                  </div>
                  <Badge variant={t.priority==="high"?"high":t.priority==="medium"?"medium":"secondary"}>{t.priority}</Badge>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={t.status==="resolved"?"low":t.status==="in_progress"?"medium":"high"}>{t.status === "in_progress" ? "In progress" : t.status}</Badge>
                  {t.assigned_to && <span className="text-xs text-muted-foreground">Assigned: {t.assigned_to}</span>}
                </div>
                <div className="text-xs text-muted-foreground">Reported {shortDate(t.created_at)}{t.resolved_at ? ` · Resolved ${shortDate(t.resolved_at)}` : ""}</div>
                <div className="flex gap-2">
                  {t.status !== "open" && <button onClick={()=>setStatus(t,"open")} className="h-8 px-3 rounded-lg border border-border text-xs hover:bg-secondary">Open</button>}
                  {t.status !== "in_progress" && <button onClick={()=>setStatus(t,"in_progress")} className="h-8 px-3 rounded-lg border border-border text-xs hover:bg-secondary">In progress</button>}
                  {t.status !== "resolved" && <button onClick={()=>setStatus(t,"resolved")} className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs">Resolve</button>}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length===0 && <Card className="md:col-span-2 xl:col-span-3"><CardContent className="p-8 text-sm text-muted-foreground">No complaints in this view.</CardContent></Card>}
      </div>
    </div>
  );
}
