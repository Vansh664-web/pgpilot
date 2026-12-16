"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { clearStudioSession, syncStudioSession } from "@/lib/auth-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null); setInfo(null);
    const { data, error } = await supabaseBrowser.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), phone: phone.trim(), role: "owner" } },
    });
    if (error) { setError(error.message); setLoading(false); return; }

    // create profile row if possible (RLS only allows inserting your own id)
    const user = data.user;
    if (user && data.session) {
      await supabaseBrowser.from("profiles").upsert({
        id: user.id, full_name: name.trim(), phone: phone.trim() || null, email: email.trim(), role: "owner"
      }, { onConflict: "id" });
    }

    if (data.session?.access_token) {
      const ok = await syncStudioSession(data.session.access_token);
      if (!ok) {
        await supabaseBrowser.auth.signOut();
        await clearStudioSession();
        setError("Account created, but we could not start your session. Please sign in.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
      return;
    }
    setInfo("Account created. Check your email to confirm, then sign in.");
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-[#0B1120] text-white p-10">
        <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
          <span className="h-9 w-9 rounded-xl bg-[#4F46E5] grid place-items-center">P</span>
          PGPilot
        </Link>
        <div className="max-w-md">
          <p className="text-sm font-medium text-indigo-300 mb-3">Start free</p>
          <h1 className="text-4xl font-semibold tracking-tight leading-tight">Your PG, finally organized.</h1>
          <p className="mt-4 text-slate-300 leading-relaxed">Set up your property, track every bed, and collect rent on time — without WhatsApp chaos and Excel sheets.</p>
        </div>
        <p className="text-sm text-slate-400">Free for up to 15 beds.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Link href="/" className="lg:hidden flex items-center gap-2 font-semibold text-lg mb-8">
            <span className="h-9 w-9 rounded-xl bg-[#4F46E5] text-white grid place-items-center">P</span>
            PGPilot
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Create your account</h2>
          <p className="mt-2 text-sm text-slate-600">Start managing your PG in minutes.</p>
          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Full name</span>
              <input required value={name} onChange={e=>setName(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="Your name" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Phone</span>
              <input value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="+91 98765 43210" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="you@example.com" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="At least 6 characters" />
            </label>
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
            {info && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</div>}
            <button disabled={loading} className="h-11 w-full rounded-xl bg-[#4F46E5] text-white text-sm font-medium hover:bg-[#4338CA] disabled:opacity-60 transition-colors">{loading ? "Creating account..." : "Create account"}</button>
          </form>
          <div className="mt-6 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4">
            <p className="text-sm font-semibold text-slate-900">Just want to look around?</p>
            <p className="mt-0.5 text-xs text-slate-600">Demo workspace sample data ke saath kholo.</p>
            <Link href="/demo" className="mt-3 h-10 w-full rounded-xl border border-indigo-200 bg-white text-[#4F46E5] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-indigo-50">Open demo</Link>
          </div>
          <p className="mt-4 text-sm text-slate-600">Already have an account? <Link href="/login" className="text-[#4F46E5] font-medium hover:underline">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
