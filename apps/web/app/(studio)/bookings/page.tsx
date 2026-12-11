"use client";

import Link from "next/link";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { CalendarCheck, CalendarClock, Check, DoorOpen, Plus, UserRoundCheck, X, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { bookingRequests, checkflows, visits, type BookingRequest, type Checkflow, type Visit } from "@/lib/ops-demo";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Tab = "requests" | "visits" | "checkflow";

const tabs: { id: Tab; label: string }[] = [
  { id: "requests", label: "Booking requests" },
  { id: "visits", label: "Visit scheduling" },
  { id: "checkflow", label: "Check-in / check-out" },
];

export default function BookingsPage() {
  const { properties, propertyId } = useProperty();
  const property = properties.find((p) => p.id === propertyId);
  const [tab, setTab] = useState<Tab>("requests");
  const [requests, setRequests] = useState<BookingRequest[]>(bookingRequests);
  const [visitsList, setVisitsList] = useState<Visit[]>(visits);

  useEffect(() => {
    (async () => {
      if (!propertyId) return;
      try {
        const { data } = await supabase.from("property_visits").select("*").eq("property_id", propertyId).order("created_at", { ascending: false }).limit(20);
        if (data && data.length) {
          setVisitsList(data.map((v: any) => ({
            id: v.id,
            name: v.name || "Visitor",
            phone: v.phone || "",
            property: property?.name || "Property",
            date: (v.visit_at || v.created_at || "").slice(0,10),
            time: (v.visit_at || "").slice(11,16) || "—",
            status: v.status === "completed" ? "completed" : v.status === "cancelled" ? "cancelled" : "scheduled",
          })));
        }
      } catch {}
    })();
  }, [propertyId, property?.name]);
  const [flows, setFlows] = useState<Checkflow[]>(checkflows);
  const [message, setMessage] = useState<string | null>(null);
  const [visitForm, setVisitForm] = useState({ name: "", phone: "", slot: "2026-12-13T11:00" });

  const pending = requests.filter((r) => r.status === "pending").length;
  const upcomingVisits = visitsList.filter((v) => v.status === "scheduled").length;
  const pendingIn = flows.filter((f) => f.type === "check-in" && f.status === "pending").length;
  const pendingOut = flows.filter((f) => f.type === "check-out" && f.status === "pending").length;

  function decide(id: string, status: BookingRequest["status"]) {
    setRequests((list) => list.map((r) => (r.id === id ? { ...r, status } : r)));
    setMessage(status === "approved" ? "Booking approved. The bed is now reserved for this applicant." : "Request declined and the applicant notified.");
  }

  function scheduleVisit() {
    if (!visitForm.name.trim() || !visitForm.phone.trim()) return;
    setVisitsList((list) => [
      { id: `vs-${Date.now()}`, name: visitForm.name.trim(), phone: visitForm.phone.trim(), property: property?.name || "Sunrise PG", date: visitForm.slot.slice(0, 10), time: visitForm.slot.slice(11, 16), status: "scheduled" },
      ...list,
    ]);
    setMessage(`Visit scheduled for ${visitForm.name.trim()} on ${shortDate(visitForm.slot.slice(0, 10))} at ${visitForm.slot.slice(11, 16)}.`);
    setVisitForm({ name: "", phone: "", slot: "2026-12-13T11:00" });
  }

  function setVisitStatus(id: string, status: Visit["status"]) {
    setVisitsList((list) => list.map((v) => (v.id === id ? { ...v, status } : v)));
  }

  function completeFlow(id: string) {
    setFlows((list) => list.map((f) => (f.id === id ? { ...f, status: "done" } : f)));
    setMessage("Flow completed. The deposit ledger and bed status are updated.");
  }

  const flowTotal = useMemo(() => flows.reduce((s, f) => s + f.deposit, 0), [flows]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">{property ? `${property.name} · ${property.city}` : "Sunrise PG"} · December 2026</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Bookings & visits</h1>
        </div>
        <Link
          href="/bookings/engine"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-primary/40"
        >
          Booking engine <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi icon={<CalendarCheck className="h-4 w-4" />} label="Pending requests" value={String(pending)} sub="Awaiting your decision" tone={pending ? "warn" : "good"} />
        <Kpi icon={<CalendarClock className="h-4 w-4" />} label="Scheduled visits" value={String(upcomingVisits)} sub="Next 7 days" tone="neutral" />
        <Kpi icon={<UserRoundCheck className="h-4 w-4" />} label="Check-ins pending" value={String(pendingIn)} sub="Deposit + dues to collect" tone={pendingIn ? "warn" : "good"} />
        <Kpi icon={<DoorOpen className="h-4 w-4" />} label="Check-outs pending" value={String(pendingOut)} sub={`${inr(flowTotal)} deposits in flow`} tone="neutral" />
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMessage(null); }} className={cn("h-9 rounded-lg px-4 text-sm font-medium transition-colors", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>
            {t.label}
          </button>
        ))}
      </div>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      {tab === "requests" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Booking requests</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Applicant</th>
                    <th className="py-2 pr-3 font-medium">Room / bed</th>
                    <th className="py-2 pr-3 font-medium">Move-in</th>
                    <th className="py-2 pr-3 font-medium">Stay</th>
                    <th className="py-2 pr-3 font-medium">Requested</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-3 pr-3">
                        <div className="font-medium">{r.name}</div>
                        <div className="text-xs text-muted-foreground">{r.phone}</div>
                        {r.note && <div className="mt-1 text-xs text-muted-foreground">{r.note}</div>}
                      </td>
                      <td className="py-3 pr-3">{r.room} · {r.bed}</td>
                      <td className="py-3 pr-3">{shortDate(r.moveIn)}</td>
                      <td className="py-3 pr-3">{r.months} months</td>
                      <td className="py-3 pr-3">{shortDate(r.createdAt)}</td>
                      <td className="py-3 pr-3"><StatusBadge status={r.status} /></td>
                      <td className="py-3">
                        {r.status === "pending" ? (
                          <div className="flex gap-1.5">
                            <button onClick={() => decide(r.id, "approved")} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" /> Approve</button>
                            <button onClick={() => decide(r.id, "declined")} className="h-8 px-3 rounded-lg border border-border text-xs font-medium inline-flex items-center gap-1"><X className="h-3.5 w-3.5" /> Decline</button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">No action needed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "visits" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Card className="xl:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Visit schedule</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {visitsList.map((v) => (
                <div key={v.id} className="rounded-xl border border-border p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{v.name}</div>
                    <div className="text-xs text-muted-foreground">{v.phone} · {shortDate(v.date)} at {v.time}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={v.status} />
                    {v.status === "scheduled" && (
                      <>
                        <button onClick={() => setVisitStatus(v.id, "completed")} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium">Mark done</button>
                        <button onClick={() => setVisitStatus(v.id, "cancelled")} className="h-8 px-3 rounded-lg border border-border text-xs font-medium">Cancel</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {visitsList.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">No visits scheduled yet.</div>}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Schedule a visit</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <Field label="Visitor name">
                <input value={visitForm.name} onChange={(e) => setVisitForm({ ...visitForm, name: e.target.value })} placeholder="e.g. Rohan Kulkarni" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" />
              </Field>
              <Field label="Phone">
                <input value={visitForm.phone} onChange={(e) => setVisitForm({ ...visitForm, phone: e.target.value })} placeholder="+91" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" />
              </Field>
              <Field label="Preferred slot">
                <input type="datetime-local" value={visitForm.slot} onChange={(e) => setVisitForm({ ...visitForm, slot: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" />
              </Field>
              <button onClick={scheduleVisit} disabled={!visitForm.name.trim() || !visitForm.phone.trim()} className="h-10 w-full rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50">
                <Plus className="h-4 w-4" /> Schedule visit
              </button>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "checkflow" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Check-in & check-out</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Tenant</th>
                    <th className="py-2 pr-3 font-medium">Room / bed</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">Deposit</th>
                    <th className="py-2 pr-3 font-medium">Dues</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {flows.map((f) => (
                    <tr key={f.id} className="border-b last:border-0">
                      <td className="py-3 pr-3 font-medium">{f.tenant}</td>
                      <td className="py-3 pr-3">{f.room} · {f.bed}</td>
                      <td className="py-3 pr-3">{shortDate(f.date)}</td>
                      <td className="py-3 pr-3"><Badge variant={f.type === "check-in" ? "info" : "grape"}>{f.type === "check-in" ? "Check-in" : "Check-out"}</Badge></td>
                      <td className="py-3 pr-3">{inr(f.deposit)}</td>
                      <td className={cn("py-3 pr-3", f.dues > 0 && "text-rose-600 font-medium")}>{f.dues > 0 ? inr(f.dues) : "—"}</td>
                      <td className="py-3 pr-3"><StatusBadge status={f.status} /></td>
                      <td className="py-3">
                        {f.status === "pending" ? (
                          <button onClick={() => completeFlow(f.id)} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium">Mark complete</button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Done</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone: "neutral" | "good" | "warn" }) {
  const toneClass = tone === "good" ? "text-emerald-700" : tone === "warn" ? "text-amber-700" : "text-muted-foreground";
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center">{icon}</div>
        </div>
        <div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div>
        <div className={cn("mt-1.5 text-xs", toneClass)}>{sub}</div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "approved" || status === "completed" || status === "done") return <Badge variant="low">{status === "done" ? "Done" : status === "approved" ? "Approved" : "Completed"}</Badge>;
  if (status === "pending" || status === "scheduled") return <Badge variant="medium">{status === "pending" ? "Pending" : "Scheduled"}</Badge>;
  if (status === "declined" || status === "cancelled") return <Badge variant="high">{status === "declined" ? "Declined" : "Cancelled"}</Badge>;
  return <Badge variant="secondary">{status}</Badge>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
