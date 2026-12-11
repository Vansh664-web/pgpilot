"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Building2,
  Check,
  CreditCard,
  Flag,
  Headphones,
  IndianRupee,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  adminAudit,
  adminDisputes,
  adminFraud,
  adminListings,
  adminTickets,
  adminVerifications,
  planMix,
  type AdminDispute,
  type AdminFraud,
  type AdminListing,
  type AdminVerification,
} from "@/lib/ops-demo";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "overview" | "verifications" | "listings" | "disputes" | "fraud" | "revenue" | "support" | "audit" | "settings";

const tabs: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "verifications", label: "Verifications", icon: BadgeCheck },
  { id: "listings", label: "Listings", icon: Building2 },
  { id: "disputes", label: "Disputes", icon: ShieldAlert },
  { id: "fraud", label: "Fraud", icon: Flag },
  { id: "revenue", label: "Revenue", icon: IndianRupee },
  { id: "support", label: "Support", icon: Headphones },
  { id: "audit", label: "Audit log", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings2 },
];

export default function AdminConsolePage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [verifications, setVerifications] = useState<AdminVerification[]>(adminVerifications);
  const [listings, setListings] = useState<AdminListing[]>(adminListings);
  const [disputes, setDisputes] = useState<AdminDispute[]>(adminDisputes);
  const [fraud, setFraud] = useState<AdminFraud[]>(adminFraud);
  const [toast, setToast] = useState<string | null>(null);
  const [auditQuery, setAuditQuery] = useState("");
  const [trialDays, setTrialDays] = useState(14);
  const [platformFee, setPlatformFee] = useState(2);

  const pendingVerifications = verifications.filter((v) => v.status === "pending").length;
  const openDisputes = disputes.filter((d) => d.status !== "resolved").length;
  const openFraud = fraud.filter((f) => f.status === "open").length;
  const liveListings = listings.filter((l) => l.status === "live").length;
  const totalOwners = planMix.reduce((s, p) => s + p.owners, 0);
  const mrr = planMix.reduce((s, p) => s + p.mrr, 0);

  const auditRows = useMemo(
    () => adminAudit.filter((a) => !auditQuery || `${a.actor} ${a.action} ${a.target}`.toLowerCase().includes(auditQuery.toLowerCase())),
    [auditQuery]
  );

  function verify(id: string, status: AdminVerification["status"]) {
    setVerifications((l) => l.map((v) => (v.id === id ? { ...v, status } : v)));
    setToast(`Verification ${status}.`);
  }

  function moderate(id: string, status: AdminListing["status"]) {
    setListings((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
    setToast(`Listing ${status}.`);
  }

  function resolveDispute(id: string) {
    setDisputes((l) => l.map((d) => (d.id === id ? { ...d, status: "resolved" } : d)));
    setToast("Dispute marked resolved. Both parties are notified.");
  }

  function actionFraud(id: string, status: AdminFraud["status"]) {
    setFraud((l) => l.map((f) => (f.id === id ? { ...f, status } : f)));
    setToast(`Fraud report ${status}.`);
  }

  function saveSettings() {
    setToast(`Platform settings saved: ${trialDays}-day trial, ${platformFee}% platform fee.`);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-foreground text-background"><ShieldCheck className="h-4 w-4" /></div>
            <div>
              <div className="text-sm font-semibold leading-none">PGPilot Admin</div>
              <div className="mt-1 text-[11px] text-muted-foreground">Platform console · admin@pgpilot</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-500" /> All systems operational</span>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-xs font-semibold">AD</div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <nav className="hidden w-52 shrink-0 lg:block" aria-label="Admin sections">
          <div className="sticky top-24 space-y-0.5">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={cn("flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors", tab === t.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </div>
        </nav>

        <main className="min-w-0 flex-1 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{tabs.find((t) => t.id === tab)?.label}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">Platform-wide trust, billing and moderation.</p>
            </div>
            {toast && <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">{toast}</span>}
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 lg:hidden">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={cn("h-8 rounded-lg px-2.5 text-xs font-medium", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{t.label}</button>
            ))}
          </div>

          {tab === "overview" && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Owner accounts" value={String(totalOwners)} sub="42 trial · 39 paid" icon={Building2} />
                <Stat label="MRR" value={inr(mrr)} sub="+₹8,400 vs last month" icon={IndianRupee} tone="good" />
                <Stat label="Live listings" value={String(liveListings)} sub={`${listings.length - liveListings} flagged or paused`} icon={BadgeCheck} />
                <Stat label="Needs review" value={String(pendingVerifications + openDisputes + openFraud)} sub={`${pendingVerifications} verifications · ${openFraud} fraud`} icon={ShieldAlert} tone={pendingVerifications + openDisputes + openFraud > 0 ? "warn" : "good"} />
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Verification queue</CardTitle></CardHeader>
                  <CardContent className="pt-0 space-y-2.5">
                    {verifications.filter((v) => v.status === "pending").map((v) => (
                      <div key={v.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{v.property}</div>
                          <div className="text-xs text-muted-foreground">{v.owner} · submitted {shortDate(v.submitted)}</div>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <button onClick={() => verify(v.id, "approved")} aria-label={`Approve ${v.property}`} className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" /></button>
                          <button onClick={() => verify(v.id, "rejected")} aria-label={`Reject ${v.property}`} className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:text-rose-600"><X className="h-3.5 w-3.5" /></button>
                        </div>
                      </div>
                    ))}
                    {verifications.filter((v) => v.status === "pending").length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Queue is clear.</p>}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Latest audit events</CardTitle></CardHeader>
                  <CardContent className="pt-0 space-y-2">
                    {adminAudit.slice(0, 5).map((a) => (
                      <div key={a.id} className="flex items-start justify-between gap-3 text-sm">
                        <div><span className="font-medium">{a.actor}</span> <span className="text-muted-foreground">{a.action}</span> <span className="text-muted-foreground">· {a.target}</span></div>
                        <span className="shrink-0 text-xs text-muted-foreground">{a.at}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {tab === "verifications" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Owner & property verifications</CardTitle>
                <p className="text-sm text-muted-foreground">Approve only when the tax ID, Aadhaar and ownership documents match.</p>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr><th className="py-2 pr-3 font-medium">Property</th><th className="py-2 pr-3 font-medium">Owner</th><th className="py-2 pr-3 font-medium">Documents</th><th className="py-2 pr-3 font-medium">Submitted</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 font-medium">Decision</th></tr>
                    </thead>
                    <tbody>
                      {verifications.map((v) => (
                        <tr key={v.id} className="border-b last:border-0">
                          <td className="py-3 pr-3 font-medium">{v.property}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{v.owner}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{v.documents}</td>
                          <td className="py-3 pr-3">{shortDate(v.submitted)}</td>
                          <td className="py-3 pr-3"><StatusBadge status={v.status} /></td>
                          <td className="py-3">
                            {v.status === "pending" ? (
                              <div className="flex gap-1.5">
                                <button onClick={() => verify(v.id, "approved")} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">Approve</button>
                                <button onClick={() => verify(v.id, "rejected")} className="h-8 rounded-lg border border-border px-3 text-xs font-medium">Reject</button>
                              </div>
                            ) : <span className="text-xs text-muted-foreground">Closed</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "listings" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Marketplace listings</CardTitle>
                <p className="text-sm text-muted-foreground">Pause listings with repeated reports; flagging hides them from discover until fixed.</p>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr><th className="py-2 pr-3 font-medium">Listing</th><th className="py-2 pr-3 font-medium">City</th><th className="py-2 pr-3 font-medium">Owner</th><th className="py-2 pr-3 font-medium">Reports</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 font-medium">Action</th></tr>
                    </thead>
                    <tbody>
                      {listings.map((l) => (
                        <tr key={l.id} className="border-b last:border-0">
                          <td className="py-3 pr-3 font-medium">{l.name}</td>
                          <td className="py-3 pr-3">{l.city}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{l.owner}</td>
                          <td className={cn("py-3 pr-3", l.reports > 2 && "font-semibold text-rose-600")}>{l.reports || "—"}</td>
                          <td className="py-3 pr-3"><StatusBadge status={l.status} /></td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {l.status !== "live" && <button onClick={() => moderate(l.id, "live")} className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium">Restore</button>}
                              {l.status !== "flagged" && <button onClick={() => moderate(l.id, "flagged")} className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium text-amber-700">Flag</button>}
                              {l.status !== "paused" && <button onClick={() => moderate(l.id, "paused")} className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium text-rose-600">Pause</button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "disputes" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Tenant ↔ owner disputes</CardTitle>
                <p className="text-sm text-muted-foreground">Deposit, pricing and electricity-split complaints escalated to the platform.</p>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                {disputes.map((d) => (
                  <div key={d.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">{d.subject}</div>
                        <div className="mt-1 text-xs text-muted-foreground">{d.tenant} vs {d.owner} · {inr(d.amount)} · opened {shortDate(d.opened)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={d.status} />
                        {d.status !== "resolved" && <button onClick={() => resolveDispute(d.id)} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">Resolve</button>}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {tab === "fraud" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Fraud & trust reports</CardTitle>
                <p className="text-sm text-muted-foreground">High severity reports should pause the listing within the hour.</p>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                {fraud.map((f) => (
                  <div key={f.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{f.target}</span>
                          <Badge size="sm" variant={f.severity === "high" ? "high" : f.severity === "medium" ? "medium" : "low"}>{f.severity}</Badge>
                          <StatusBadge status={f.status} />
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{f.reason}</p>
                        <div className="mt-1 text-xs text-muted-foreground">Reported by {f.reporter} · {shortDate(f.created)}</div>
                      </div>
                      {f.status === "open" && (
                        <div className="flex shrink-0 gap-1.5">
                          <button onClick={() => actionFraud(f.id, "actioned")} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">Take action</button>
                          <button onClick={() => actionFraud(f.id, "dismissed")} className="h-8 rounded-lg border border-border px-3 text-xs font-medium">Dismiss</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {tab === "revenue" && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat label="MRR" value={inr(mrr)} sub={`${totalOwners} owner accounts`} icon={IndianRupee} tone="good" />
                <Stat label="ARPU" value={inr(Math.round(mrr / totalOwners))} sub="Average per owner" icon={CreditCard} />
                <Stat label="Trials ending" value="6" sub="In the next 7 days" icon={BarChart3} />
              </div>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Plan mix</CardTitle></CardHeader>
                <CardContent className="pt-0 space-y-3">
                  {planMix.map((p) => {
                    const pct = Math.round((p.owners / totalOwners) * 100);
                    return (
                      <div key={p.plan}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="font-medium">{p.plan}</span>
                          <span className="text-muted-foreground">{p.owners} owners · {inr(p.mrr)}/mo</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </>
          )}

          {tab === "support" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Support inbox</CardTitle>
                <p className="text-sm text-muted-foreground">Every account issue, newest first.</p>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr><th className="py-2 pr-3 font-medium">Account</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 pr-3 font-medium">Channel</th><th className="py-2 pr-3 font-medium">Opened</th><th className="py-2 font-medium">Status</th></tr>
                    </thead>
                    <tbody>
                      {adminTickets.map((t) => (
                        <tr key={t.id} className="border-b last:border-0">
                          <td className="py-3 pr-3 font-medium">{t.account}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{t.subject}</td>
                          <td className="py-3 pr-3 capitalize">{t.channel}</td>
                          <td className="py-3 pr-3">{shortDate(t.opened)}</td>
                          <td className="py-3"><StatusBadge status={t.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "audit" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Audit log</CardTitle>
                <div className="relative mt-2 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} placeholder="Search actor, action or target" className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm" />
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr><th className="py-2 pr-3 font-medium">Actor</th><th className="py-2 pr-3 font-medium">Action</th><th className="py-2 pr-3 font-medium">Target</th><th className="py-2 font-medium">When</th></tr>
                    </thead>
                    <tbody>
                      {auditRows.map((a) => (
                        <tr key={a.id} className="border-b last:border-0">
                          <td className="py-3 pr-3 font-medium">{a.actor}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{a.action}</td>
                          <td className="py-3 pr-3">{a.target}</td>
                          <td className="py-3 text-muted-foreground">{a.at}</td>
                        </tr>
                      ))}
                      {auditRows.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">No audit events match.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "settings" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Trial & billing defaults</CardTitle></CardHeader>
                <CardContent className="pt-0 space-y-3">
                  <Field label={`Free trial length · ${trialDays} days`}>
                    <input type="range" min={7} max={30} value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
                  </Field>
                  <Field label={`Platform fee · ${platformFee}%`}>
                    <input type="range" min={0} max={5} step={0.5} value={platformFee} onChange={(e) => setPlatformFee(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
                  </Field>
                  <button onClick={saveSettings} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Save platform settings</button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Operations</CardTitle></CardHeader>
                <CardContent className="pt-0 space-y-3 text-sm">
                  <Toggle label="Auto-pause listings with 5+ open reports" defaultChecked />
                  <Toggle label="Require PAN + Aadhaar for verification" defaultChecked />
                  <Toggle label="Send weekly digest to owner accounts" defaultChecked />
                  <Toggle label="Allow cash payments marked by owners" />
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: string; sub: string; icon: typeof BarChart3; tone?: "good" | "warn" }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-secondary text-muted-foreground"><Icon className="h-4 w-4" /></div>
        </div>
        <div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div>
        <div className={cn("mt-1.5 text-xs", tone === "good" ? "text-emerald-700" : tone === "warn" ? "text-amber-700" : "text-muted-foreground")}>{sub}</div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (["approved", "resolved", "live", "actioned", "closed"].includes(status)) return <Badge variant="low" size="sm">{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
  if (["pending", "reviewing", "waiting", "flagged"].includes(status)) return <Badge variant="medium" size="sm">{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
  if (["rejected", "open", "paused", "dismissed"].includes(status)) return <Badge variant="high" size="sm">{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
  return <Badge variant="secondary" size="sm">{status}</Badge>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}

function Toggle({ label, defaultChecked }: { label: string; defaultChecked?: boolean }) {
  const [on, setOn] = useState(!!defaultChecked);
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
      <span className="text-sm">{label}</span>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-secondary border border-border")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform", on ? "translate-x-4 left-0.5" : "left-0.5")} />
      </button>
    </label>
  );
}
