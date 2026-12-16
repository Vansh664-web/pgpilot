"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, Zap } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { syncStudioSession } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-redirect";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabaseBrowser.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;
      const ok = await syncStudioSession(data.session.access_token);
      if (ok && active) router.replace(next);
    });
    return () => { active = false; };
  }, [router, next]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    const { data, error } = await supabaseBrowser.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setError(error.message); setLoading(false); return; }
    const token = data.session?.access_token;
    if (!token) {
      setError("Could not start a session. Please try again.");
      setLoading(false);
      return;
    }
    const ok = await syncStudioSession(token);
    if (!ok) {
      await supabaseBrowser.auth.signOut();
      setError("Could not verify your session. Please try again.");
      setLoading(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-[#0B1120] text-white p-10">
        <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
          <span className="h-9 w-9 rounded-xl bg-[#4F46E5] grid place-items-center">P</span>
          PGPilot
        </Link>
        <div className="max-w-md">
          <p className="text-sm font-medium text-indigo-300 mb-3">PG Owner Management Studio</p>
          <h1 className="text-4xl font-semibold tracking-tight leading-tight">Run your PG on autopilot.</h1>
          <p className="mt-4 text-slate-300 leading-relaxed">Track beds, collect rent, split electricity bills, and manage tenants from one clean dashboard.</p>
        </div>
        <p className="text-sm text-slate-400">Built for Indian PG owners.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Link href="/" className="lg:hidden flex items-center gap-2 font-semibold text-lg mb-8">
            <span className="h-9 w-9 rounded-xl bg-[#4F46E5] text-white grid place-items-center">P</span>
            PGPilot
          </Link>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
          <p className="mt-2 text-sm text-slate-600">Sign in to your workspace and pick up right where you left off.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email address</span>
              <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="you@example.com" autoComplete="email" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input type="password" required value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400" placeholder="Your password" autoComplete="current-password" />
            </label>
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
            <button disabled={loading} className="h-11 w-full rounded-xl bg-[#4F46E5] text-white text-sm font-medium hover:bg-[#4338CA] disabled:opacity-60 transition-all active:scale-[0.98]">
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="flex items-center gap-3 my-6">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-100 text-[#4F46E5]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">Explore the demo workspace</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Sample PG data ke saath dekho — bina signup ke.
                </p>
              </div>
            </div>
            <Link href="/demo" className="mt-3 h-10 w-full rounded-xl border border-indigo-200 bg-white text-[#4F46E5] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-indigo-50 transition-colors">
              <Zap className="h-4 w-4" /> Open demo
            </Link>
          </div>

          <p className="mt-6 text-sm text-slate-600">New to PGPilot? <Link href="/register" className="text-[#4F46E5] font-medium hover:underline">Create an account</Link></p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="min-h-screen grid place-items-center text-sm text-slate-500">Loading...</div>}><LoginForm /></Suspense>;
}
