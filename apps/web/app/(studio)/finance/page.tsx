"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDashboardData, upsertPaymentForTenant, getPropertyMeta, listPaymentProofs, updatePaymentProof } from "@/lib/data";
import { useProperty } from "../property-context";
import { inr, shortDate } from "@/lib/format";
import type { Tenant, Payment, Expense, Property, Bed, Room, PaymentProof } from "@/lib/types";
import { supabase } from "@/lib/supabase/client";

export default function FinancePage() {
  const { propertyId, properties, role } = useProperty();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [property, setProperty] = useState<Property | null>(null);
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const month = "2026-12-01";
  async function load() {
    if (!propertyId) return;
    const [d, p, pr] = await Promise.all([getDashboardData(propertyId), getPropertyMeta(propertyId), listPaymentProofs(propertyId)]);
    setTenants(d.tenants.filter(t=>t.status!=='past'));
    setPayments(d.payments); setExpenses(d.expenses); setBeds(d.beds); setRooms(d.rooms); setProperty(p); setProofs(pr);
  }
  useEffect(() => { load(); }, [propertyId]);
  const monthPayments = payments.filter(p=>p.month===month);
  const payByTenant = useMemo(()=>{ const m=new Map<string,Payment>(); monthPayments.forEach(p=>m.set(p.tenant_id,p)); return m; },[monthPayments]);
  const collected = monthPayments.reduce((s,p)=>s+Number(p.amount_paid||0),0);
  const pending = monthPayments.reduce((s,p)=>s+Math.max(Number(p.amount_due)-Number(p.amount_paid),0),0);
  const expenseTotal = expenses.reduce((s,e)=>s+Number(e.amount||0),0);
  const net = collected - expenseTotal;
  const propName = property?.name || properties.find(p=>p.id===propertyId)?.name || "PG";

  async function markPaid(t: Tenant) {
    setSaving(t.id);
    try {
      const existing = payByTenant.get(t.id);
      const amount = Number(existing?.amount_due ?? t.monthly_rent);
      const receiptNumber = `${property?.receipt_prefix || "PGP"}-${month.slice(0,7).replace('-','')}-${t.id.slice(0,4).toUpperCase()}`;
      const { error } = await supabase.from('payments').upsert({
        tenant_id: t.id, property_id: propertyId, month,
        amount_due: amount, amount_paid: amount, status: 'paid', mode: 'upi',
        paid_at: new Date().toISOString(),
        electricity_amount: Number(existing?.electricity_amount ?? 0),
        receipt_number: receiptNumber,
        notes: existing?.notes || 'Rent payment'
      }, { onConflict: 'tenant_id,month' });
      if (error) throw error;
      await load();
      const updated = (await supabase.from('payments').select('*').eq('tenant_id', t.id).eq('month', month).single()).data as Payment;
      if (updated) receipt(updated, t);
    } finally { setSaving(null); }
  }

  function sendReminder(t: Tenant) {
    const p = payByTenant.get(t.id);
    const due = Math.max(Number(p?.amount_due ?? t.monthly_rent) - Number(p?.amount_paid ?? 0), 0);
    const elec = Number(p?.electricity_amount ?? 0);
    const rent = Number(p?.amount_due ?? t.monthly_rent) - elec;
    const bed = beds.find(b=>b.id===t.bed_id);
    const room = bed ? rooms.find(r=>r.id===bed.room_id) : null;
    const roomBed = room ? `${room.name} / ${bed?.label}` : 'Unassigned';
    const msg = encodeURIComponent(
`Hi ${t.full_name}, this is a gentle reminder from ${propName}.

Room/Bed: ${roomBed}
Rent: ${inr(rent)}${elec > 0 ? `\nElectricity: ${inr(elec)}` : ''}
Total due: ${inr(due)}
Due date: 5 Dec 2026

Please pay via UPI: ${property?.owner_upi_id || 'UPI ID available at office'}
Thank you.`);
    const phone = (t.phone || "").replace(/[^\d]/g, "");
    window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
  }

  function receipt(p: Payment, t: Tenant) {
    const win = window.open("", "_blank", "width=820,height=900");
    if (!win) return;
    const elec = Number(p.electricity_amount || 0);
    const rent = Number(p.amount_paid || p.amount_due) - elec;
    const receiptNo = p.receipt_number || `${property?.receipt_prefix || "PGP"}-${Date.now().toString().slice(-6)}`;
    win.document.write(`<!doctype html><html><head><title>Receipt ${receiptNo}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;padding:40px;color:#111;max-width:760px;margin:0 auto}
        .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1e3a8a;padding-bottom:16px}
        h1{margin:0;font-size:28px;color:#1e3a8a} .muted{color:#555;font-size:13px}
        .badge{display:inline-block;background:#ecfdf5;color:#166534;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600}
        table{width:100%;border-collapse:collapse;margin-top:20px} td,th{padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:14px}
        th{text-align:left;color:#555;font-weight:500} .total td{font-weight:700;font-size:16px;border-top:2px solid #111}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}
        .box{background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:14px}
        .label{font-size:11px;color:#666;text-transform:uppercase;letter-spacing:.04em}
        .val{margin-top:4px;font-size:14px;font-weight:500}
        .footer{margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#666;display:flex;justify-content:space-between}
        @media print{body{padding:20px}}
      </style></head><body>
      <div class="top">
        <div>
          <h1>${propName}</h1>
          <div class="muted">${property?.address || ''}</div>
          <div class="muted">Owner: ${property?.owner_name || '—'} ${property?.owner_pan ? '· PAN: '+property.owner_pan : ''}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:20px;font-weight:700">Rent Receipt</div>
          <div class="muted">Receipt No: ${receiptNo}</div>
          <div style="margin-top:8px"><span class="badge">PAID</span></div>
        </div>
      </div>
      <div class="grid">
        <div class="box"><div class="label">Billed to</div><div class="val">${t.full_name}</div><div class="muted" style="margin-top:4px">${t.phone||''}</div><div class="muted">Aadhaar: ${t.id_proof_number||'—'}</div></div>
        <div class="box"><div class="label">Payment details</div><div class="val">December 2026</div><div class="muted" style="margin-top:4px">Mode: ${(p.mode||'UPI').toUpperCase()}</div><div class="muted">Paid on: ${p.paid_at ? new Date(p.paid_at).toLocaleString('en-IN') : new Date().toLocaleString('en-IN')}</div></div>
      </div>
      <table>
        <thead><tr><th>Description</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>
          <tr><td>Monthly room rent (Dec 2026)</td><td style="text-align:right">${inr(rent > 0 ? rent : Number(p.amount_paid))}</td></tr>
          ${elec > 0 ? `<tr><td>Electricity charges (room sub-meter split)</td><td style="text-align:right">${inr(elec)}</td></tr>` : ''}
          <tr class="total"><td>Total paid</td><td style="text-align:right">${inr(Number(p.amount_paid))}</td></tr>
        </tbody>
      </table>
      <div class="footer">
        <div>This is a computer-generated receipt.</div>
        <div>PGPilot</div>
      </div>
      <script>window.onload=()=>window.print()</script>
      </body></html>`);
    win.document.close();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">December 2026</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Rent & expenses</h1>
      </div>

      {role === "owner" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Collected</div><div className="mt-2 text-2xl font-semibold">{inr(collected)}</div></CardContent></Card>
          <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Pending</div><div className="mt-2 text-2xl font-semibold text-amber-700">{inr(pending)}</div></CardContent></Card>
          <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Net (after expenses)</div><div className="mt-2 text-2xl font-semibold text-emerald-700">{inr(net)}</div></CardContent></Card>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Warden view: profit and expense analytics are hidden. You can log payments and send reminders.</div>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Monthly rent dues</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30"><tr className="text-left text-muted-foreground"><th className="px-4 py-3 font-medium">Tenant</th><th className="px-4 py-3 font-medium">Rent</th><th className="px-4 py-3 font-medium">Electricity</th><th className="px-4 py-3 font-medium">Total due</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead>
              <tbody>
                {tenants.map(t => {
                  const p = payByTenant.get(t.id);
                  const status = p?.status || 'pending';
                  const elec = Number(p?.electricity_amount ?? 0);
                  const total = Number(p?.amount_due ?? t.monthly_rent);
                  const rent = total - elec;
                  return (
                    <tr key={t.id} className="border-b last:border-0">
                      <td className="px-4 py-3"><div className="font-medium">{t.full_name}</div><div className="text-xs text-muted-foreground">{t.phone}</div></td>
                      <td className="px-4 py-3">{inr(rent > 0 ? rent : Number(t.monthly_rent))}</td>
                      <td className="px-4 py-3">{elec > 0 ? inr(elec) : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-4 py-3 font-medium">{inr(total)}</td>
                      <td className="px-4 py-3"><Badge variant={status==='paid'?'low':status==='partial'?'medium':status==='overdue'?'high':'secondary'}>{status}</Badge></td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 flex-wrap">
                          {status !== 'paid' && (
                            <>
                              <button onClick={()=>sendReminder(t)} className="h-8 px-3 rounded-lg border border-border text-xs font-medium hover:bg-secondary">WhatsApp reminder</button>
                              <button onClick={()=>markPaid(t)} disabled={saving===t.id} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50">{saving===t.id?'Saving...':'Mark paid (UPI)'}</button>
                              <button onClick={async ()=>{ const due = Math.max(Number(p?.amount_due ?? t.monthly_rent) - Number(p?.amount_paid ?? 0), 0); const res = await fetch('/api/payments/create-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerKey:'demo-owner',tenantId:t.id,propertyId,month:'2026-12-01',amount:due,tenantName:t.full_name,phone:t.phone})}); const data = await res.json(); if(data.url){ window.open(data.url,'_blank'); } else { alert(data.error || 'Could not create link'); } }} className="h-8 px-3 rounded-lg border border-primary/30 text-primary text-xs">Pay link</button>
                            </>
                          )}
                          {status === 'paid' && p && <button onClick={()=>receipt(p,t)} className="h-8 px-3 rounded-lg border border-border text-xs font-medium hover:bg-secondary">Download receipt</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Payment proof verifications</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30"><tr className="text-left text-muted-foreground"><th className="px-4 py-3 font-medium">Tenant</th><th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">UTR</th><th className="px-4 py-3 font-medium">Screenshot</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Action</th></tr></thead>
              <tbody>
                {proofs.map(pr => {
                  const t = tenants.find(x=>x.id===pr.tenant_id) || { full_name: 'Tenant' } as any;
                  return (
                    <tr key={pr.id} className="border-b last:border-0">
                      <td className="px-4 py-3 font-medium">{t.full_name}</td>
                      <td className="px-4 py-3">{inr(Number(pr.amount))}</td>
                      <td className="px-4 py-3 text-muted-foreground">{pr.utr || '—'}</td>
                      <td className="px-4 py-3">{pr.screenshot_url ? <a href={pr.screenshot_url} target="_blank" className="text-primary underline text-xs">View</a> : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-4 py-3"><Badge variant={pr.status==='approved'?'low':pr.status==='rejected'?'high':'medium'}>{pr.status}</Badge></td>
                      <td className="px-4 py-3">
                        {pr.status === 'pending' && (
                          <div className="flex gap-2">
                            <button onClick={async ()=>{ await updatePaymentProof(pr.id,{status:'approved'}); const tenant = tenants.find(x=>x.id===pr.tenant_id); if (tenant) { await upsertPaymentForTenant(tenant.id, propertyId, pr.month, Number(pr.amount), Number(pr.amount), 'upi'); } await load(); }} className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs">Approve</button>
                            <button onClick={async ()=>{ await updatePaymentProof(pr.id,{status:'rejected'}); await load(); }} className="h-8 px-3 rounded-lg border border-border text-xs">Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {proofs.length===0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No payment proofs submitted.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {role === "owner" && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Expenses</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/30"><tr className="text-left text-muted-foreground"><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Category</th><th className="px-4 py-3 font-medium">Note</th><th className="px-4 py-3 font-medium">Amount</th></tr></thead>
                <tbody>
                  {expenses.map(e => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="px-4 py-3 text-muted-foreground">{shortDate(e.incurred_on)}</td>
                      <td className="px-4 py-3 capitalize">{e.category.replace('_',' ')}</td>
                      <td className="px-4 py-3 text-muted-foreground">{e.note || '—'}</td>
                      <td className="px-4 py-3 font-medium">{inr(Number(e.amount))}</td>
                    </tr>
                  ))}
                  {expenses.length===0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No expenses recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
