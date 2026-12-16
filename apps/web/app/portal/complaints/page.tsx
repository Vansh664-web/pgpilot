"use client";
import { useEffect, useState } from "react";
import { getTenantPortalData, submitPortalComplaint } from "@/lib/data";
import type { Tenant, Ticket } from "@/lib/types";
import { shortDate } from "@/lib/format";

export default function PortalComplaintsPage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Plumbing");
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() { try { const d = await getTenantPortalData(); setTenant(d.tenant); setTickets(d.tickets); } catch (e: any) { setMsg(e.message || "Could not load complaints"); } }
  useEffect(() => { load(); }, []);

  async function submit() {
    if (!tenant || !title.trim()) return;
    setSaving(true); setMsg(null);
    try {
      await submitPortalComplaint({
        title: title.trim(), category,
        notes: photo ? "Photo attached (portal)" : null,
      });
      setTitle(""); setPhoto(null); setMsg("Complaint submitted.");
      await load();
    } catch (e: any) { setMsg(e.message || "Could not submit complaint"); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Complaints</h1>
        <p className="text-sm text-muted-foreground mt-1">Report an issue and track status.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Issue</div><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Bathroom tap leaking" className="h-10 w-full rounded-xl border border-border px-3 text-sm" /></label>
        <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Category</div>
          <select value={category} onChange={e=>setCategory(e.target.value)} className="h-10 w-full rounded-xl border border-border px-3 text-sm">
            {['Wi-Fi','Plumbing','Electrical','Housekeeping','Food','Other'].map(c=><option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Photo (optional)</div><input type="file" accept="image/*" onChange={async e=>{ const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>setPhoto(String(r.result)); r.readAsDataURL(f); }} className="text-sm" /></label>
        {photo && <img src={photo} alt="Complaint photo" className="max-h-40 rounded-xl border border-border object-contain" />}
        <button onClick={submit} disabled={saving || !title.trim()} className="h-10 w-full rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Submitting..." : "Submit complaint"}</button>
        {msg && <div className="text-xs text-emerald-700">{msg}</div>}
      </div>

      <div className="space-y-3">
        <div className="text-sm font-medium">Your tickets</div>
        {tickets.map(t => (
          <div key={t.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium">{t.title}</div>
                <div className="text-xs text-muted-foreground mt-1">{t.category || 'Other'} · {shortDate(t.created_at)}</div>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full ${t.status==='resolved'?'bg-emerald-50 text-emerald-700':t.status==='in_progress'?'bg-amber-50 text-amber-700':'bg-rose-50 text-rose-700'}`}>{t.status === 'in_progress' ? 'In progress' : t.status}</span>
            </div>
          </div>
        ))}
        {tickets.length===0 && <div className="text-sm text-muted-foreground">No complaints yet.</div>}
      </div>
    </div>
  );
}
