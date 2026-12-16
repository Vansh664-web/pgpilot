"use client";
import { useEffect, useState } from "react";
import { getTenantPortalData, createPaymentProof, upsertMealPreference } from "@/lib/data";
import type { Tenant, Property, Payment, PaymentProof, MealPreference } from "@/lib/types";
import { inr, shortDate } from "@/lib/format";

export default function PortalHomePage() {
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [room, setRoom] = useState<any>(null);
  const [bed, setBed] = useState<any>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [utr, setUtr] = useState("");
  const [amount, setAmount] = useState("");
  const [fileData, setFileData] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [meal, setMeal] = useState<MealPreference | null>(null);
  const [mealMsg, setMealMsg] = useState<string | null>(null);
  const now = new Date();
  const istNow = new Date(now.getTime() + 330 * 60 * 1000);
  const month = `${istNow.toISOString().slice(0, 7)}-01`;
  const today = istNow.toISOString().slice(0, 10);

  async function load() {
    setLoading(true);
    try {
      const d = await getTenantPortalData();
      setTenant(d.tenant); setProperty(d.property); setRoom(d.room); setBed(d.bed); setPayments(d.payments); setProofs(d.proofs);
      const due = d.payments.find((p: Payment) => p.month.slice(0, 7) === month.slice(0, 7));
      setAmount(String(due ? Math.max(Number(due.amount_due)-Number(due.amount_paid),0) : d.tenant.monthly_rent));
      setMeal(d.meal ?? null);
    } catch (e: any) {
      setMsg(e.message || "Could not load portal");
      setTenant(null);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const due = payments.find(p=>p.month.slice(0, 7) === month.slice(0, 7));
  const dueAmount = Math.max(Number(due?.amount_due ?? tenant?.monthly_rent ?? 0) - Number(due?.amount_paid ?? 0), 0);
  const elec = Number(due?.electricity_amount ?? 0);
  const rent = Number(due?.amount_due ?? tenant?.monthly_rent ?? 0) - elec;

  async function submitProof() {
    if (!tenant || !property) return;
    setSaving(true); setMsg(null);
    try {
      await createPaymentProof({ property_id: property.id, tenant_id: tenant.id, payment_id: due?.id || null, month, amount: Number(amount || dueAmount), utr: utr || null, screenshot_url: fileData, note: null, status: "pending" });
      setMsg("Payment proof submitted. Owner will verify it.");
      setUtr(""); setFileData(null);
      await load();
    } catch (e:any) { setMsg(e.message || "Failed to submit"); }
    finally { setSaving(false); }
  }

  async function toggleMeal(key: 'breakfast'|'lunch'|'dinner') {
    if (!tenant || !property) return;
    const hour = new Date().getHours();
    const cutoff = key === 'breakfast' ? 9 : key === 'lunch' ? 13 : 16;
    if (hour >= cutoff) { setMealMsg(`${key.charAt(0).toUpperCase()+key.slice(1)} cutoff passed (${cutoff}:00).`); return; }
    try {
      const next = {
        date: today,
        breakfast: meal?.breakfast ?? true,
        lunch: meal?.lunch ?? true,
        dinner: meal?.dinner ?? true,
        [key]: !(meal?.[key] ?? true),
      };
      const saved = await upsertMealPreference(next);
      setMeal(saved);
      setMealMsg("Meal preference updated.");
    } catch (e: any) {
      setMealMsg(e.message || "Could not update meal preference.");
    }
  }

  if (loading) return <div className="py-10 text-sm text-muted-foreground">Loading...</div>;
  if (!tenant) return <div className="py-10 text-sm text-muted-foreground">No tenant session.</div>;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">Welcome back</p>
        <h1 className="text-xl font-semibold tracking-tight mt-1">{tenant.full_name}</h1>
        <p className="text-sm text-muted-foreground mt-1">{property?.name} · {room?.name || "Room"} / {bed?.label || "Bed"}</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Current month due</div>
          <span className={`text-xs px-2 py-1 rounded-full ${dueAmount <= 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{dueAmount <= 0 ? "Paid" : "Pending"}</span>
        </div>
        <div className="text-2xl font-semibold">{inr(dueAmount)}</div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-muted/40 p-3"><div className="text-xs text-muted-foreground">Rent</div><div className="font-medium mt-1">{inr(rent > 0 ? rent : Number(tenant.monthly_rent))}</div></div>
          <div className="rounded-xl bg-muted/40 p-3"><div className="text-xs text-muted-foreground">Electricity</div><div className="font-medium mt-1">{elec > 0 ? inr(elec) : "—"}</div></div>
        </div>
        <div className="text-xs text-muted-foreground">Due date: 5 Dec 2026 · Pay via UPI to {property?.owner_upi_id || "owner UPI"}</div>
        <a href={`upi://pay?pa=${encodeURIComponent(property?.owner_upi_id || '')}&pn=${encodeURIComponent(property?.owner_name || 'PG Owner')}&am=${dueAmount}&cu=INR`} className="block h-10 rounded-xl bg-primary text-primary-foreground text-sm font-medium grid place-items-center">Pay via UPI</a>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="text-sm font-medium">Upload payment screenshot</div>
        <p className="text-xs text-muted-foreground">After paying, submit UTR/screenshot so the owner can verify.</p>
        <input value={utr} onChange={e=>setUtr(e.target.value)} placeholder="UTR / transaction ID (optional)" className="h-10 w-full rounded-xl border border-border px-3 text-sm" />
        <input value={amount} onChange={e=>setAmount(e.target.value)} type="number" placeholder="Amount paid" className="h-10 w-full rounded-xl border border-border px-3 text-sm" />
        <input type="file" accept="image/*" onChange={async e=>{ const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>setFileData(String(r.result)); r.readAsDataURL(f); }} className="text-sm" />
        {fileData && <img src={fileData} alt="Payment screenshot preview" className="rounded-xl border border-border max-h-40 object-contain" />}
        <button onClick={submitProof} disabled={saving} className="h-10 w-full rounded-xl border border-border bg-background text-sm font-medium disabled:opacity-50">{saving ? "Submitting..." : "Submit for verification"}</button>
        {msg && <div className="text-xs text-emerald-700">{msg}</div>}
        {proofs[0] && <div className="text-xs text-muted-foreground">Last proof: {proofs[0].status} · {shortDate(proofs[0].created_at)}</div>}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div>
          <div className="text-sm font-medium">Today's meals</div>
          <p className="text-xs text-muted-foreground mt-1">Toggle before cutoff (Breakfast 9:00 AM, Lunch 1:00 PM, Dinner 4:00 PM).</p>
        </div>
        {(["breakfast","lunch","dinner"] as const).map(k => {
          const on = meal?.[k] ?? true;
          return (
            <button key={k} onClick={()=>toggleMeal(k)} className="w-full flex items-center justify-between rounded-xl border border-border px-3 py-3">
              <span className="text-sm capitalize">{k}</span>
              <span className={`text-xs px-2.5 py-1 rounded-full ${on ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{on ? "Eating today" : "Skip meal"}</span>
            </button>
          );
        })}
        {mealMsg && <div className="text-xs text-muted-foreground">{mealMsg}</div>}
      </div>
    </div>
  );
}
