"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDashboardData, moveOutTenant } from "@/lib/data";
import { useProperty } from "../property-context";
import { inr, shortDate } from "@/lib/format";
import type { Tenant, Bed, Room, Payment } from "@/lib/types";
import { X } from "lucide-react";

export default function TenantsPage() {
  const { propertyId, role } = useProperty();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all"|"active"|"on_notice"|"past">("all");
  const [settleFor, setSettleFor] = useState<Tenant | null>(null);
  const [moveOutDate, setMoveOutDate] = useState("2026-12-11");
  const [damage, setDamage] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const month = "2026-12-01";

  async function load() { if (!propertyId) return; const d = await getDashboardData(propertyId); setTenants(d.tenants); setBeds(d.beds); setRooms(d.rooms); setPayments(d.payments); }
  useEffect(() => { load(); }, [propertyId]);

  const filtered = tenants.filter(t => (filter==='all' || t.status===filter) && (t.full_name.toLowerCase().includes(q.toLowerCase()) || (t.phone||'').includes(q)));
  const settlePayment = useMemo(() => settleFor ? payments.find(p=>p.tenant_id===settleFor.id && p.month===month) : null, [settleFor, payments]);
  const unpaidRent = settleFor ? Math.max(Number(settlePayment?.amount_due ?? settleFor.monthly_rent) - Number(settlePayment?.amount_paid ?? 0) - Number(settlePayment?.electricity_amount ?? 0), 0) : 0;
  const unpaidElectricity = settleFor ? (Number(settlePayment?.electricity_amount ?? 0) > 0 && Number(settlePayment?.amount_paid ?? 0) < Number(settlePayment?.amount_due ?? 0) ? Math.min(Number(settlePayment?.electricity_amount ?? 0), Math.max(Number(settlePayment?.amount_due ?? 0)-Number(settlePayment?.amount_paid ?? 0),0)) : 0) : 0;
  const deposit = settleFor ? Number(settleFor.security_deposit || 0) : 0;
  const damageAmt = Math.max(Number(damage || 0), 0);
  const refund = Math.max(deposit - unpaidRent - unpaidElectricity - damageAmt, 0);
  const shortNotice = settleFor ? (() => {
    if (!settleFor.notice_date) return true;
    const notice = new Date(settleFor.notice_date);
    const out = new Date(moveOutDate);
    const diff = (out.getTime() - notice.getTime()) / (1000*60*60*24);
    return diff < 30;
  })() : false;

  async function confirmMoveOut() {
    if (!settleFor) return;
    setSaving(true); setMsg(null);
    try {
      await moveOutTenant({
        tenantId: settleFor.id, propertyId, bedId: settleFor.bed_id, month, moveOutDate,
        noticeGiven: !shortNotice,
        securityDeposit: deposit, unpaidRent, unpaidElectricity, damageDeduction: damageAmt, refundAmount: refund,
        notes: notes || undefined,
      });
      setMsg(`${settleFor.full_name} moved out. Bed is now vacant. Refund ${inr(refund)} recorded.`);
      setSettleFor(null); setDamage("0"); setNotes("");
      await load();
    } catch (e:any) { setMsg(e.message || "Move-out failed"); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">Manage residents</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Tenants</h1>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name or phone" className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring w-64" />
          <select value={filter} onChange={e=>setFilter(e.target.value as any)} className="h-9 rounded-lg border border-border bg-card px-3 text-sm">
            <option value="all">All</option><option value="active">Active</option><option value="on_notice">On notice</option><option value="past">Past</option>
          </select>
        </div>
      </div>
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr className="text-left text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Tenant</th><th className="px-4 py-3 font-medium">Room / bed</th><th className="px-4 py-3 font-medium">Rent</th><th className="px-4 py-3 font-medium">KYC</th><th className="px-4 py-3 font-medium">Move-in</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => {
                  const bed = beds.find(b=>b.id===t.bed_id);
                  const room = bed ? rooms.find(r=>r.id===bed.room_id) : null;
                  return (
                    <tr key={t.id} className="border-b last:border-0">
                      <td className="px-4 py-3"><div className="font-medium">{t.full_name}</div><div className="text-xs text-muted-foreground">{t.phone}</div></td>
                      <td className="px-4 py-3 text-muted-foreground">{room ? `${room.name} · ${bed?.label}` : 'Unassigned'}</td>
                      <td className="px-4 py-3">{inr(Number(t.monthly_rent))}</td>
                      <td className="px-4 py-3"><span className={t.kyc_status==='verified'?'text-emerald-700':'text-amber-700'}>{t.kyc_status === 'verified' ? 'Aadhaar verified' : 'KYC pending'}</span></td>
                      <td className="px-4 py-3 text-muted-foreground">{shortDate(t.move_in_date)}</td>
                      <td className="px-4 py-3"><Badge variant={t.status==='active'?'low':t.status==='on_notice'?'medium':'secondary'}>{t.status==='on_notice'?'On notice':t.status}</Badge></td>
                      <td className="px-4 py-3">
                        {t.status !== 'past' ? (
                          <button onClick={()=>{ setSettleFor(t); setMoveOutDate(new Date().toISOString().slice(0,10)); setDamage("0"); setNotes(""); }} className="h-8 px-3 rounded-lg border border-border text-xs font-medium hover:bg-secondary">Initiate move-out</button>
                        ) : <span className="text-xs text-muted-foreground">Settled</span>}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length===0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No tenants found.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {settleFor && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/20" onClick={()=>setSettleFor(null)} />
          <div className="absolute right-0 top-0 h-full w-full max-w-lg bg-card border-l border-border shadow-2xl flex flex-col">
            <div className="h-16 px-5 border-b border-border flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Move-out settlement</div>
                <div className="text-xs text-muted-foreground mt-0.5">{settleFor.full_name}</div>
              </div>
              <button onClick={()=>setSettleFor(null)} className="h-8 w-8 rounded-lg border border-border grid place-items-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {shortNotice && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Short notice: move-out is less than 30 days from notice date (or no notice recorded).</div>}
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Move-out date</div><input type="date" value={moveOutDate} onChange={e=>setMoveOutDate(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" /></label>
                <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Notice date</div><div className="h-9 flex items-center rounded-lg border border-border bg-muted/30 px-3 text-sm">{settleFor.notice_date ? shortDate(settleFor.notice_date) : "Not recorded"}</div></label>
              </div>
              <div className="rounded-2xl border border-border p-4 space-y-3">
                <Row label="Security deposit held" value={inr(deposit)} />
                <Row label="Unpaid rent (Dec)" value={inr(unpaidRent)} danger={unpaidRent>0} />
                <Row label="Unpaid electricity" value={inr(unpaidElectricity)} danger={unpaidElectricity>0} />
                <label className="flex items-center justify-between gap-4">
                  <span className="text-sm text-muted-foreground">Damages / cleaning</span>
                  <input type="number" value={damage} onChange={e=>setDamage(e.target.value)} className="h-9 w-32 rounded-lg border border-border bg-background px-3 text-sm text-right" />
                </label>
                <div className="border-t border-border pt-3 flex items-center justify-between">
                  <span className="text-sm font-medium">Final refundable amount</span>
                  <span className="text-lg font-semibold text-emerald-700">{inr(refund)}</span>
                </div>
              </div>
              <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Notes (optional)</div><textarea value={notes} onChange={e=>setNotes(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm min-h-[80px]" placeholder="Damage details, handover notes..." /></label>
              <p className="text-xs text-muted-foreground">Confirming will mark the tenant as past, free their bed on the dashboard, and record the refund in finance.</p>
            </div>
            <div className="p-5 border-t border-border flex gap-2">
              <button onClick={()=>setSettleFor(null)} className="h-10 px-4 rounded-lg border border-border text-sm font-medium hover:bg-secondary">Cancel</button>
              <button onClick={confirmMoveOut} disabled={saving || role==="warden" && refund>0 && false} className="flex-1 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Settling..." : `Confirm move-out · Refund ${inr(refund)}`}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return <div className="flex items-center justify-between gap-4"><span className="text-sm text-muted-foreground">{label}</span><span className={`text-sm font-medium ${danger ? "text-rose-700" : ""}`}>{value}</span></div>;
}
