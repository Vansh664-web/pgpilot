"use client";
import { useEffect, useState } from "react";
import { getTenantPortalData, createTenantNotice } from "@/lib/data";
import type { Tenant, TenantNotice } from "@/lib/types";
import { shortDate } from "@/lib/format";

export default function PortalNoticePage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [notices, setNotices] = useState<TenantNotice[]>([]);
  const [date, setDate] = useState(() => new Date(Date.now() + 330 * 60 * 1000 + 30 * 86400000).toISOString().slice(0, 10));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() { try { const d = await getTenantPortalData(); setTenant(d.tenant); setNotices(d.notices); } catch (e: any) { setMsg(e.message || "Could not load notices"); } }
  useEffect(() => { load(); }, []);

  async function submit() {
    if (!tenant) return;
    setSaving(true); setMsg(null);
    try {
      await createTenantNotice({ preferred_move_out_date: date, message: message || null });
      setMsg("Move-out notice submitted. Owner has been notified.");
      setMessage("");
      await load();
    } catch (e: any) { setMsg(e.message || "Could not submit notice"); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Move-out notice</h1>
        <p className="text-sm text-muted-foreground mt-1">Submit your preferred move-out date.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Preferred move-out date</div><input type="date" value={date} onChange={e=>setDate(e.target.value)} className="h-10 w-full rounded-xl border border-border px-3 text-sm" /></label>
        <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Message (optional)</div><textarea value={message} onChange={e=>setMessage(e.target.value)} className="w-full rounded-xl border border-border px-3 py-2 text-sm min-h-[90px]" placeholder="Reason or handover notes" /></label>
        <button onClick={submit} disabled={saving} className="h-10 w-full rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Submitting..." : "Submit notice"}</button>
        {msg && <div className="text-xs text-emerald-700">{msg}</div>}
      </div>

      <div className="space-y-3">
        <div className="text-sm font-medium">Previous notices</div>
        {notices.map(n => (
          <div key={n.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">Move-out: {shortDate(n.preferred_move_out_date)}</div>
                <div className="text-xs text-muted-foreground mt-1">{n.message || "No message"}</div>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full ${n.status==='acknowledged'?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>{n.status}</span>
            </div>
          </div>
        ))}
        {notices.length===0 && <div className="text-sm text-muted-foreground">No notices submitted.</div>}
      </div>
    </div>
  );
}
