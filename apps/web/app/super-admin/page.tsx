"use client";
import { useState } from "react";
import { inr } from "@/lib/format";

export default function SuperAdminPage() {
  const [secret, setSecret] = useState("");
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true); setErr(null);
    try {
      const res = await fetch("/api/super-admin/metrics", { headers: { "x-super-admin-secret": secret } });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setData(json);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }

  async function action(path: string, body: any) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "x-super-admin-secret": secret }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) { alert(json.error || "Failed"); return; }
    await load();
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Super Admin</h1>
          <p className="text-sm text-muted-foreground mt-1">Platform control panel. Protected by SUPER_ADMIN_SECRET.</p>
        </div>
        <div className="flex gap-2 max-w-lg">
          <input value={secret} onChange={e=>setSecret(e.target.value)} type="password" placeholder="Super admin secret" className="h-10 flex-1 rounded-lg border border-border px-3 text-sm" />
          <button onClick={load} disabled={loading} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium">{loading ? "Loading..." : "Load"}</button>
        </div>
        {err && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{err}</div>}
        {data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Stat label="PG owners/properties" value={String(data.totals.properties)} />
              <Stat label="Active beds" value={String(data.totals.activeBeds)} />
              <Stat label="MRR" value={inr(data.totals.mrr)} />
              <Stat label="Leads" value={String(data.totals.enquiries)} />
            </div>
            <div className="rounded-2xl border border-border bg-white p-4">
              <h2 className="font-semibold mb-3">Properties</h2>
              <div className="overflow-auto">
                <table className="w-full text-sm"><thead className="border-b"><tr className="text-left text-muted-foreground"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">City</th><th className="py-2 pr-3">Verified</th><th className="py-2">Action</th></tr></thead>
                  <tbody>{(data.properties||[]).map((p:any)=>(<tr key={p.id} className="border-b last:border-0"><td className="py-2 pr-3 font-medium">{p.name}</td><td className="py-2 pr-3">{p.city}</td><td className="py-2 pr-3">{p.is_verified ? "Yes" : "No"}</td><td className="py-2"><button onClick={()=>action("/api/super-admin/verify-property",{propertyId:p.id,is_verified:!p.is_verified})} className="h-8 px-3 rounded-lg border border-border text-xs">{p.is_verified ? "Unverify" : "Verify listing"}</button></td></tr>))}</tbody>
                </table>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-white p-4">
              <h2 className="font-semibold mb-3">Subscriptions</h2>
              <div className="overflow-auto">
                <table className="w-full text-sm"><thead className="border-b"><tr className="text-left text-muted-foreground"><th className="py-2 pr-3">Owner key</th><th className="py-2 pr-3">Plan</th><th className="py-2 pr-3">Status</th><th className="py-2">Action</th></tr></thead>
                  <tbody>{(data.subscriptions||[]).map((s:any)=>(<tr key={s.id} className="border-b last:border-0"><td className="py-2 pr-3">{s.owner_key}</td><td className="py-2 pr-3">{s.plan_id}</td><td className="py-2 pr-3">{s.status}</td><td className="py-2"><button onClick={()=>action("/api/super-admin/extend-trial",{subscriptionId:s.id,days:14})} className="h-8 px-3 rounded-lg border border-border text-xs">Extend trial 14 days</button></td></tr>))}</tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-border bg-white p-4"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-2 text-2xl font-semibold">{value}</div></div>;
}
