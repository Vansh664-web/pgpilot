"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase/client";

type Plan = { id: string; name: string; price_inr: number; bed_limit: number | null; property_limit: number | null; features: string[] };
type Sub = { id: string; plan_id: string; status: string; trial_ends_at: string | null; current_period_end: string | null; owner_key: string };

const OWNER_KEY = "demo-owner"; // replace with real auth user id in production

export default function BillingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [sub, setSub] = useState<Sub | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [p, s] = await Promise.all([
      supabase.from("plans").select("*").order("price_inr"),
      supabase.from("subscriptions").select("*").eq("owner_key", OWNER_KEY).maybeSingle(),
    ]);
    setPlans(((p.data as any[]) || []).map((x) => ({ ...x, features: Array.isArray(x.features) ? x.features : [] })));
    setSub((s.data as any) || null);
  }
  useEffect(() => { load(); }, []);

  async function choosePlan(planId: string) {
    setLoading(true); setMsg(null);
    try {
      const plan = plans.find(p => p.id === planId);
      if (!plan) return;
      if (plan.price_inr === 0) {
        await supabase.from("subscriptions").upsert({ owner_key: OWNER_KEY, plan_id: "starter", status: "active" }, { onConflict: "owner_key" });
        setMsg("Starter plan activated.");
        await load();
        return;
      }
      // Razorpay checkout: server creates order/subscription; here we use a simple checkout handoff.
      const res = await fetch("/api/billing/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId, ownerKey: OWNER_KEY }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      if (data.url) { window.location.href = data.url; return; }
      setMsg(data.message || "Checkout created. Complete payment in Razorpay.");
    } catch (e: any) { setMsg(e.message); }
    finally { setLoading(false); }
  }

  const current = sub?.plan_id || "starter";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Settings</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Billing & plan</h1>
        <p className="text-sm text-muted-foreground mt-1">Choose a plan based on your PG size. Upgrade anytime.</p>
      </div>
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map(plan => {
          const active = current === plan.id;
          return (
            <Card key={plan.id} className={active ? "border-primary ring-1 ring-primary/20" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {active && <Badge variant="low">Current</Badge>}
                </div>
                <div className="mt-2 text-2xl font-semibold">{plan.price_inr === 0 ? "Free" : `₹${plan.price_inr}`}<span className="text-sm font-normal text-muted-foreground">{plan.price_inr ? "/month" : ""}</span></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {(plan.features || []).map((f: string) => <li key={f} className="flex gap-2"><span className="text-emerald-600">✓</span><span>{f}</span></li>)}
                </ul>
                <button disabled={loading || active} onClick={() => choosePlan(plan.id)} className="h-10 w-full rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                  {active ? "Current plan" : plan.price_inr === 0 ? "Use Starter" : `Upgrade to ${plan.name}`}
                </button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Plan limits</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Starter is limited to 1 property and 15 beds. If you try to add a 16th bed or 2nd property, PGPilot will ask you to upgrade.</p>
          <p>Status: <span className="font-medium text-foreground">{sub?.status || "no subscription (Starter default)"}</span>{sub?.trial_ends_at ? ` · trial ends ${new Date(sub.trial_ends_at).toLocaleDateString("en-IN")}` : ""}</p>
          <p><a href="/settings/payments" className="text-primary underline">Connect Razorpay for tenant payment links</a></p>
        </CardContent>
      </Card>
    </div>
  );
}
