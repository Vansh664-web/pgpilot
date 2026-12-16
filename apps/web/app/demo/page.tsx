import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, Users, IndianRupee, Wrench, ShieldAlert, Sparkles, MessageCircle } from "lucide-react";

const beds = [
  { room: "101", type: "Double", items: [{ label: "A", name: "Rahul Sharma", status: "Paid", tone: "paid" }, { label: "B", name: "Amit Verma", status: "Due ₹7,500", tone: "due" }] },
  { room: "102", type: "Triple", items: [{ label: "A", name: "Saurabh Singh", status: "Paid", tone: "paid" }, { label: "B", name: "Vikas Yadav", status: "Notice", tone: "notice" }, { label: "C", name: "Vacant", status: "Available", tone: "vacant" }] },
  { room: "201", type: "Double", items: [{ label: "A", name: "Neha Gupta", status: "Paid", tone: "paid" }, { label: "B", name: "Priya Jain", status: "Paid", tone: "paid" }] },
  { room: "202", type: "Single", items: [{ label: "A", name: "Rohit Kumar", status: "Partial ₹3,000", tone: "due" }] },
];

const dues = [
  { name: "Amit Verma", room: "101-B", amount: "₹7,500", due: "Due 5 Dec" },
  { name: "Rohit Kumar", room: "202-A", amount: "₹3,000", due: "Partial" },
  { name: "Deepak Tomar", room: "302-A", amount: "₹7,000", due: "Due 5 Dec" },
];

function toneClass(tone: string) {
  if (tone === "paid") return "bg-emerald-50 border-emerald-200 text-emerald-800";
  if (tone === "due") return "bg-amber-50 border-amber-200 text-amber-800";
  if (tone === "notice") return "bg-rose-50 border-rose-200 text-rose-800";
  return "bg-slate-50 border-slate-200 text-slate-500";
}

export default function DemoPage() {
  if (process.env.NEXT_PUBLIC_SITE_MODE !== "demo") redirect("/");
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-800">Demo workspace (sample data)</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-700/90">
              Ye sirf demo data hai. Real PG manage karne ke liye apna account banao.
            </p>
          </div>
          <Link href="/register" className="ml-auto hidden sm:inline-flex h-9 px-4 rounded-lg bg-[#4F46E5] text-white text-sm font-medium items-center">Start free</Link>
        </div>

        <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
          <div>
            <p className="text-sm text-slate-500">December 2026</p>
            <h1 className="text-2xl font-semibold tracking-tight mt-1">Sunrise PG · Overview</h1>
            <p className="text-sm text-slate-500 mt-1">Dayalbagh, Agra · Owner view</p>
          </div>
          <div className="flex gap-2">
            <Link href="/portal/login" className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium inline-flex items-center">Tenant portal</Link>
            <Link href="/register" className="h-10 px-4 rounded-lg bg-[#4F46E5] text-white text-sm font-medium inline-flex items-center gap-2">Use this for my PG <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <Kpi icon={<Users className="h-4 w-4" />} label="Beds occupied" value="11/14" sub="79% occupancy" tone="indigo" />
          <Kpi icon={<IndianRupee className="h-4 w-4" />} label="Rent collected (Dec)" value="₹68,500" sub="₹18,000 pending" tone="green" />
          <Kpi icon={<Building2 className="h-4 w-4" />} label="Move-outs in 30 days" value="1" sub="Vikas Yadav · 102-B" tone="amber" />
          <Kpi icon={<Wrench className="h-4 w-4" />} label="Open tickets" value="2" sub="1 high priority" tone="rose" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Bed matrix</h2>
                <p className="text-xs text-slate-500 mt-0.5">Live occupancy by room</p>
              </div>
              <div className="flex gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Paid</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" />Due</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" />Vacant</span>
              </div>
            </div>
            <div className="p-5 grid sm:grid-cols-2 gap-4">
              {beds.map((room) => (
                <div key={room.room} className="rounded-xl border border-slate-100 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-medium">Room {room.room}</p>
                    <span className="text-[10px] px-2 py-1 rounded-full bg-slate-100 text-slate-600">{room.type}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {room.items.map((b) => (
                      <div key={b.label} className={`rounded-lg border p-3 ${toneClass(b.tone)}`}>
                        <p className="text-[10px] opacity-80">Bed {b.label}</p>
                        <p className="text-sm font-semibold mt-1 truncate">{b.name}</p>
                        <p className="text-[10px] mt-1">{b.status}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="font-semibold">Pending dues</h2>
                <p className="text-xs text-slate-500 mt-0.5">Action needed this month</p>
              </div>
              <div className="p-3 space-y-2">
                {dues.map((d) => (
                  <div key={d.name} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{d.name}</p>
                      <p className="text-xs text-slate-500">{d.room} · {d.due}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-amber-700">{d.amount}</p>
                      <p className="text-[10px] text-[#4F46E5] inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />Remind</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#0B1120] text-white p-5">
              <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium"><Sparkles className="h-4 w-4" />Ready for your PG?</div>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">Yahi dashboard apne PG ke real data ke saath use karo — beds, rent, WhatsApp reminders, sab.</p>
              <Link href="/register" className="mt-4 h-10 w-full rounded-xl bg-[#4F46E5] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#4338CA]">Create your workspace <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone: "indigo"|"green"|"amber"|"rose" }) {
  const ring = { indigo: "text-[#4F46E5] bg-indigo-50", green: "text-emerald-600 bg-emerald-50", amber: "text-amber-600 bg-amber-50", rose: "text-rose-600 bg-rose-50" }[tone];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">{label}</span>
        <span className={`h-8 w-8 rounded-lg grid place-items-center ${ring}`}>{icon}</span>
      </div>
      <div className="mt-3 text-2xl font-semibold text-slate-950">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  );
}
