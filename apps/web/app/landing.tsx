"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Building2, Zap, MessageCircle, FileText, UtensilsCrossed, ShieldCheck, ChevronRight, Check, Menu, X } from "lucide-react";

const fadeUp = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } };
const stagger = { show: { transition: { staggerChildren: 0.08 } } };

export function Landing() {
  const [beds, setBeds] = useState(40);
  const [open, setOpen] = useState(false);
  const hoursSaved = Math.round(beds * 0.6);
  const moneySaved = (beds * 120).toLocaleString("en-IN");

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg tracking-tight">
            <span className="h-9 w-9 rounded-xl bg-[#4F46E5] text-white grid place-items-center shadow-sm">P</span>
            <span>PGPilot</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#how" className="hover:text-slate-900">How it works</a>
            <a href="#roi" className="hover:text-slate-900">Savings</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
          </nav>
          <div className="hidden md:flex items-center gap-3">
            <Link href="/login" className="h-10 px-4 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 inline-flex items-center">Log in</Link>
            <Link href="/register" className="h-10 px-4 rounded-lg bg-[#4F46E5] text-white text-sm font-medium hover:bg-[#4338CA] inline-flex items-center gap-2 shadow-sm shadow-indigo-500/20">Start free trial <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <button onClick={()=>setOpen(v=>!v)} className="md:hidden h-10 w-10 grid place-items-center rounded-lg border border-slate-200">{open?<X className="h-4 w-4"/>:<Menu className="h-4 w-4"/>}</button>
        </div>
        {open && <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 text-sm">
          <a href="#features" onClick={()=>setOpen(false)} className="block text-slate-700">Features</a>
          <a href="#how" onClick={()=>setOpen(false)} className="block text-slate-700">How it works</a>
          <a href="#pricing" onClick={()=>setOpen(false)} className="block text-slate-700">Pricing</a>
          <Link href="/login" className="block text-slate-700">Log in</Link>
          <Link href="/register" className="block h-10 px-4 rounded-lg bg-[#4F46E5] text-white font-medium inline-flex items-center">Start free trial</Link>
        </div>}
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(79,70,229,0.18),transparent)]" />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-10 md:pt-24 md:pb-16 grid lg:grid-cols-2 gap-12 items-center">
            <motion.div variants={stagger} initial="hidden" animate="show">
              <motion.div variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 mb-5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Built for Indian PG owners
              </motion.div>
              <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05] text-slate-950">
                Run your PG on <span className="text-[#4F46E5]">autopilot</span>.
              </motion.h1>
              <motion.p variants={fadeUp} className="mt-5 text-lg text-slate-600 max-w-xl leading-relaxed">
                From beds to bijli bills — track occupancy, collect rent, split electricity, and send WhatsApp reminders from one clean dashboard.
              </motion.p>
              <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
                <Link href="/register" className="h-12 px-6 rounded-xl bg-[#4F46E5] text-white font-medium hover:bg-[#4338CA] inline-flex items-center gap-2 shadow-lg shadow-indigo-500/25 transition-transform active:scale-[0.97]">
                  Start free trial <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/demo" className="h-12 px-6 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 inline-flex items-center gap-2">
                  See live demo <ChevronRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <motion.p variants={fadeUp} className="mt-5 text-sm text-slate-500">Free up to 15 beds · No credit card · Setup in 5 minutes · Works on desktop & mobile</motion.p>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.6, delay: 0.15 } }} className="relative">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between bg-slate-50/80">
                  <div className="flex items-center gap-2"><div className="h-2.5 w-2.5 rounded-full bg-rose-300"/><div className="h-2.5 w-2.5 rounded-full bg-amber-300"/><div className="h-2.5 w-2.5 rounded-full bg-emerald-300"/></div>
                  <span className="text-xs text-slate-500">PGPilot — Owner Dashboard</span>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">Live</span>
                </div>
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <MockKpi label="Rent collected" value="₹1,42,000" sub="Dec 2026" color="text-emerald-600" />
                    <MockKpi label="Occupancy" value="94%" sub="47/50 beds" color="text-[#4F46E5]" />
                    <MockKpi label="Pending" value="₹8,500" sub="2 tenants" color="text-amber-600" />
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-medium text-slate-800">Ground Floor · Room 101</p>
                      <span className="text-[10px] px-2 py-1 rounded-full bg-slate-100 text-slate-600">Triple</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { bed: "Bed A", name: "Rahul", status: "Paid", cls: "bg-emerald-50 border-emerald-200 text-emerald-700" },
                        { bed: "Bed B", name: "Amit", status: "Due", cls: "bg-amber-50 border-amber-200 text-amber-700" },
                        { bed: "Bed C", name: "Vacant", status: "—", cls: "bg-slate-50 border-slate-200 text-slate-500" },
                      ].map(b => (
                        <div key={b.bed} className={`rounded-lg border p-3 ${b.cls}`}>
                          <p className="text-[10px] opacity-80">{b.bed}</p>
                          <p className="text-sm font-semibold mt-1">{b.name}</p>
                          <p className="text-[10px] mt-1">{b.status}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl bg-[#0B1120] text-white p-3">
                    <div className="h-8 w-8 rounded-lg bg-emerald-500/20 text-emerald-300 grid place-items-center"><MessageCircle className="h-4 w-4"/></div>
                    <div className="flex-1 min-w-0"><p className="text-xs font-medium">WhatsApp reminder ready</p><p className="text-[11px] text-slate-400 truncate">“Hi Amit, rent ₹7,500 due for Dec…”</p></div>
                    <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10">Send</span>
                  </div>
                </div>
              </div>
              <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute -left-4 top-20 hidden sm:block rounded-xl border border-slate-200 bg-white shadow-lg px-3 py-2">
                <p className="text-[10px] text-slate-500">Rent collected</p>
                <p className="text-sm font-semibold text-emerald-600">+₹7,500</p>
              </motion.div>
              <motion.div animate={{ y: [0, 6, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }} className="absolute -right-3 bottom-24 hidden sm:block rounded-xl border border-slate-200 bg-white shadow-lg px-3 py-2">
                <p className="text-[10px] text-slate-500">Electricity split</p>
                <p className="text-sm font-semibold text-[#4F46E5]">Auto-calculated</p>
              </motion.div>
            </motion.div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#4F46E5]">Features</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">Everything your PG needs. Nothing it doesn't.</h2>
            <p className="mt-4 text-slate-600">Built for the real work of running a PG in India — not a generic property tool.</p>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Feature icon={<Building2 className="h-5 w-5"/>} title="Visual bed matrix" desc="See every floor, room, and bed at a glance. Know what's occupied, vacant, or on notice in seconds." />
            <Feature icon={<Zap className="h-5 w-5"/>} title="Electricity sub-meter split" desc="Enter meter readings room-wise and auto-split the bill equally among active tenants. Add to rent in one click." />
            <Feature icon={<MessageCircle className="h-5 w-5"/>} title="WhatsApp rent reminders" desc="Send a pre-filled WhatsApp reminder with rent, electricity breakup, due date, and UPI ID — in one tap." />
            <Feature icon={<FileText className="h-5 w-5"/>} title="PDF receipts & reports" desc="Generate professional rent receipts and export rent register, expenses, and police verification lists." />
            <Feature icon={<UtensilsCrossed className="h-5 w-5"/>} title="Mess & meal headcount" desc="Tenants toggle meals before cutoff. You get exact plate counts for breakfast, lunch, and dinner." />
            <Feature icon={<ShieldCheck className="h-5 w-5"/>} title="Owner & warden roles" desc="Give wardens access to operations without exposing profit, expenses, or financial deletions." />
          </div>
        </section>

        <section id="how" className="bg-[#0B1120] text-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className="text-sm font-medium text-indigo-300">How it works</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">Up and running in 5 minutes.</h2>
            <div className="mt-10 grid md:grid-cols-3 gap-6">
              {[
                { n: "01", title: "Add your PG", desc: "Create your property, floors, rooms, and beds — or import from CSV in one click." },
                { n: "02", title: "Onboard tenants", desc: "Add tenant details, KYC, and rent. Assign beds and start tracking from day one." },
                { n: "03", title: "Collect on time", desc: "Track dues, split electricity, send WhatsApp reminders, and mark payments with receipts." },
              ].map(s => (
                <div key={s.n} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <p className="text-sm font-mono text-indigo-300">{s.n}</p>
                  <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-slate-300 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="roi" className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-sm font-medium text-[#4F46E5]">Savings calculator</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">See what you save every month.</h2>
              <p className="mt-4 text-slate-600">Less chasing, fewer missed dues, no manual bill splits. Adjust for your PG size.</p>
              <div className="mt-8">
                <label className="text-sm font-medium text-slate-700">Number of beds: <span className="text-[#4F46E5]">{beds}</span></label>
                <input type="range" min={10} max={200} value={beds} onChange={e=>setBeds(Number(e.target.value))} className="mt-3 w-full accent-[#4F46E5]" />
                <div className="flex justify-between text-xs text-slate-400 mt-1"><span>10</span><span>200</span></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">Hours saved / month</p>
                <p className="mt-2 text-4xl font-semibold text-slate-950">{hoursSaved}<span className="text-lg text-slate-400 ml-1">hrs</span></p>
                <p className="mt-2 text-sm text-slate-500">from reminders, tracking &amp; bills</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                <p className="text-sm text-emerald-700">Rent leakage prevented</p>
                <p className="mt-2 text-4xl font-semibold text-emerald-700">₹{moneySaved}</p>
                <p className="mt-2 text-sm text-emerald-700/80">estimated monthly recovery</p>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-slate-200">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#4F46E5]">Pricing</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">Simple pricing that grows with you.</h2>
          </div>
          <div className="mt-10 grid md:grid-cols-3 gap-4">
            <PriceCard name="Starter" price="Free" note="Up to 15 beds" features={["1 property","Up to 15 beds","Rent tracking","PDF receipts","Tenant portal"]} cta="Start free" href="/register" />
            <PriceCard name="Pro" price="₹699" note="/month" features={["Up to 3 properties","Unlimited beds","Electricity split","Mess tracker","Warden role","Public PG site","WhatsApp reminders"]} cta="Start free trial" href="/register" featured />
            <PriceCard name="Enterprise" price="₹1,999" note="/month" features={["Unlimited properties","Custom receipt branding","Priority support","Bulk reports","Super admin controls"]} cta="Talk to us" href="/register" />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-20">
          <div className="rounded-3xl bg-[#0B1120] text-white p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Stop running your PG on WhatsApp and Excel.</h2>
              <p className="mt-3 text-slate-300 max-w-xl">Get a clean system for beds, rent, bills, and tenants. Free for small PGs.</p>
            </div>
            <Link href="/register" className="h-12 px-6 rounded-xl bg-[#4F46E5] text-white font-medium hover:bg-[#4338CA] inline-flex items-center gap-2 shrink-0 shadow-lg shadow-indigo-500/25">Start free trial <ArrowRight className="h-4 w-4"/></Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-medium text-slate-700"><span className="h-7 w-7 rounded-lg bg-[#4F46E5] text-white grid place-items-center text-xs">P</span>PGPilot</div>
          <p>© 2026 PGPilot. Built for Indian PG owners.</p>
        </div>
      </footer>
    </div>
  );
}

function MockKpi({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
      <p className="text-[10px] text-slate-500">{label}</p>
      <p className={`text-lg font-semibold mt-1 ${color}`}>{value}</p>
      <p className="text-[10px] text-slate-400 mt-1">{sub}</p>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 hover:shadow-md hover:-translate-y-0.5 transition-all">
      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-[#4F46E5] grid place-items-center">{icon}</div>
      <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
    </div>
  );
}

function PriceCard({ name, price, note, features, cta, href, featured }: { name: string; price: string; note: string; features: string[]; cta: string; href: string; featured?: boolean }) {
  return (
    <div className={`rounded-2xl border p-6 ${featured ? "border-[#4F46E5] bg-white shadow-xl shadow-indigo-500/10 ring-1 ring-[#4F46E5]/20" : "border-slate-200 bg-white"}`}>
      {featured && <span className="inline-flex mb-4 text-[11px] font-medium px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">Most popular</span>}
      <h3 className="text-lg font-semibold">{name}</h3>
      <div className="mt-3 flex items-end gap-1"><span className="text-3xl font-semibold">{price}</span><span className="text-sm text-slate-500 mb-1">{note}</span></div>
      <ul className="mt-5 space-y-2.5">
        {features.map(f => <li key={f} className="flex gap-2 text-sm text-slate-600"><Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />{f}</li>)}
      </ul>
      <Link href={href} className={`mt-6 h-11 w-full rounded-xl text-sm font-medium inline-flex items-center justify-center ${featured ? "bg-[#4F46E5] text-white hover:bg-[#4338CA]" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}>{cta}</Link>
    </div>
  );
}
