"use client";

import { useMemo, useState } from "react";
import { Banknote, Check, Truck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { salaries as salarySeed, vendors as vendorSeed, type SalaryRow, type Vendor } from "@/lib/ops-demo";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "salaries" | "vendors";

export default function PayrollPage() {
  const [tab, setTab] = useState<Tab>("salaries");
  const [rows, setRows] = useState<SalaryRow[]>(salarySeed);
  const [vendors] = useState<Vendor[]>(vendorSeed);
  const [message, setMessage] = useState<string | null>(null);

  const payrollTotal = rows.reduce((s, r) => s + r.monthly, 0);
  const pendingTotal = rows.filter((r) => r.status === "pending").reduce((s, r) => s + r.monthly, 0);
  const vendorTotal = vendors.filter((v) => v.status === "active").reduce((s, v) => s + v.monthlySpend, 0);

  function pay(id: string) {
    setRows((l) => l.map((r) => (r.id === id ? { ...r, status: "paid", paidOn: "2026-12-11" } : r)));
    setMessage("Salary marked paid and recorded in December expenses.");
  }

  const vendorCats = useMemo(() => Array.from(new Set(vendors.map((v) => v.category))).length, [vendors]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Sunrise PG · Staff & suppliers</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Payroll & vendors</h1>
        <p className="text-sm text-muted-foreground mt-1">Pay staff salaries on time and keep recurring vendor spend in one ledger.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Monthly payroll</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><Users className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(payrollTotal)}</div><div className="mt-1.5 text-xs text-muted-foreground">{rows.length} staff members</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Pending payouts</div><div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center"><Banknote className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(pendingTotal)}</div><div className="mt-1.5 text-xs text-amber-700">{rows.filter((r) => r.status === "pending").length} salaries pending</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Vendor spend</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><Truck className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(vendorTotal)}</div><div className="mt-1.5 text-xs text-muted-foreground">Across {vendorCats} categories</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {([{ id: "salaries", label: "Salaries" }, { id: "vendors", label: "Vendors" }] as const).map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMessage(null); }} className={cn("h-9 rounded-lg px-4 text-sm font-medium", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>{t.label}</button>
        ))}
      </div>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      {tab === "salaries" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">December payroll</CardTitle>
            <p className="text-sm text-muted-foreground">Marking a salary paid books it under staff expenses for the month.</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Name</th>
                    <th className="py-2 pr-3 font-medium">Role</th>
                    <th className="py-2 pr-3 font-medium">Monthly</th>
                    <th className="py-2 pr-3 font-medium">Paid on</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-3 pr-3 font-medium">{r.name}</td>
                      <td className="py-3 pr-3 text-muted-foreground">{r.role}</td>
                      <td className="py-3 pr-3">{inr(r.monthly)}</td>
                      <td className="py-3 pr-3">{r.paidOn ? shortDate(r.paidOn) : "—"}</td>
                      <td className="py-3 pr-3">{r.status === "paid" ? <Badge variant="low" size="sm">Paid</Badge> : <Badge variant="medium" size="sm">Pending</Badge>}</td>
                      <td className="py-3">
                        {r.status === "pending" ? (
                          <button onClick={() => pay(r.id)} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" /> Mark paid</button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Vendors & recurring suppliers</CardTitle>
            <p className="text-sm text-muted-foreground">Monthly spend tracked per supplier; paused vendors are excluded from totals.</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Vendor</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium">Phone</th>
                    <th className="py-2 pr-3 font-medium">Monthly spend</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {vendors.map((v) => (
                    <tr key={v.id} className="border-b last:border-0">
                      <td className="py-3 pr-3 font-medium">{v.name}</td>
                      <td className="py-3 pr-3 text-muted-foreground">{v.category}</td>
                      <td className="py-3 pr-3">{v.phone}</td>
                      <td className="py-3 pr-3">{inr(v.monthlySpend)}</td>
                      <td className="py-3">{v.status === "active" ? <Badge variant="low" size="sm">Active</Badge> : <Badge variant="secondary" size="sm">Paused</Badge>}</td>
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
