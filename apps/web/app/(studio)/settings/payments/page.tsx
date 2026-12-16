"use client";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PaymentSettingsPage() {
  const [keyId, setKeyId] = useState("");
  const [secret, setSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true); setMsg(null);
    try {
      const res = await fetch("/api/payments/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razorpayKeyId: keyId, razorpayKeySecret: secret, razorpayWebhookSecret: webhookSecret }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed");
      setMsg("Razorpay keys saved securely on server. Tenants can now receive Pay Rent Online links.");
      setSecret(""); setWebhookSecret("");
    } catch (e: any) { setMsg(e.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Settings</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Payment gateway</h1>
        <p className="text-sm text-muted-foreground mt-1">Connect Razorpay to generate rent payment links for tenants. Keys are stored server-side and never exposed to browser clients.</p>
      </div>
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Razorpay keys</CardTitle></CardHeader>
        <CardContent className="space-y-3 max-w-xl">
          <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Key ID</div><input value={keyId} onChange={e=>setKeyId(e.target.value)} className="h-10 w-full rounded-lg border border-border px-3 text-sm" placeholder="rzp_live_..." /></label>
          <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Key Secret</div><input value={secret} onChange={e=>setSecret(e.target.value)} type="password" className="h-10 w-full rounded-lg border border-border px-3 text-sm" placeholder="secret" /></label>
          <label className="block"><div className="text-xs text-muted-foreground mb-1.5">Webhook secret</div><input value={webhookSecret} onChange={e=>setWebhookSecret(e.target.value)} type="password" className="h-10 w-full rounded-lg border border-border px-3 text-sm" placeholder="webhook secret" /></label>
          <button onClick={save} disabled={saving || !keyId} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Saving..." : "Save keys"}</button>
        </CardContent>
      </Card>
    </div>
  );
}
