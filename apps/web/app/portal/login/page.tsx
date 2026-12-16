"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { tenantLogin } from "@/lib/data";

export default function PortalLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(null);
    try {
      const acc = await tenantLogin(phone.trim(), pin.trim());
      if (!acc) { setErr("No tenant account found for this phone and PIN."); return; }
      router.replace("/portal");
      router.refresh();
    } catch (e: any) { setErr(e.message || "Login failed"); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 md:py-16 flex items-center justify-center">
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="hidden md:block p-8">
          <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground grid place-items-center font-semibold text-lg">P</div>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-900">PGPilot Tenant Portal</h1>
          <p className="mt-4 text-base text-slate-600 max-w-md">Check dues, upload payment proof, download receipts, raise complaints, and submit move-out notice from any device.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 max-w-md">
            {["Rent & electricity breakup","UPI proof upload","Meal preferences","Complaint tracking"].map(t => (
              <div key={t} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{t}</div>
            ))}
          </div>
        </div>
        <div className="mx-auto w-full max-w-md bg-white rounded-3xl border border-border shadow-sm px-6 py-8">
          <div className="mb-8 md:mb-6">
            <div className="md:hidden h-11 w-11 rounded-2xl bg-primary text-primary-foreground grid place-items-center font-semibold">P</div>
            <h2 className="mt-5 md:mt-0 text-2xl font-semibold tracking-tight">Tenant sign in</h2>
            <p className="mt-2 text-sm text-muted-foreground">Use the phone number and PIN shared by your PG owner.</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <div className="text-sm font-medium mb-1.5">Phone number</div>
              <input value={phone} onChange={e=>setPhone(e.target.value)} className="h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="+91 98765 43210" autoComplete="tel" />
            </label>
            <label className="block">
              <div className="text-sm font-medium mb-1.5">PIN</div>
              <input value={pin} onChange={e=>setPin(e.target.value)} type="password" className="h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="4-digit PIN" autoComplete="current-password" />
            </label>
            {err && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</div>}
            <button disabled={loading} className="h-11 w-full rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{loading ? "Signing in..." : "Sign in"}</button>
          </form>
          <p className="mt-6 text-xs text-muted-foreground">Use the phone number and PIN provided by your PG owner.</p>
        </div>
      </div>
    </div>
  );
}
