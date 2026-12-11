"use client";

import { useState } from "react";
import { CheckCircle2, HandCoins, MinusCircle, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { deposits as seed, type DepositRow } from "@/lib/ops-demo";
import { depositRefund } from "@/lib/billing";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "all" | "held" | "due" | "settled";

export default function DepositsPage() {
  const [rows, setRows] = useState<DepositRow[]>(seed);
  const [filter, setFilter] = useState<Filter>("all");
  const [message, setMessage] = useState<string | null>(null);

  const heldTotal = rows.filter((r) => r.status !== "settled").reduce((s, r) => s + r.deposit, 0);
  const refundOf = (r: DepositRow) => depositRefund({ deposit: r.deposit, unpaidRent: r.unpaidRent, unpaidElectricity: r.unpaidElectricity, damage: r.damage });
  const dueTotal = rows.filter((r) => r.status === "due").reduce((s, r) => s + Math.max(refundOf(r), 0), 0);
  const settledTotal = rows.filter((r) => r.status === "settled").length;
  const visible = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  function settle(id: string) {
    setRows((l) => l.map((r) => (r.id === id ? { ...r, status: "settled" } : r)));
    setMessage("Deposit settled. Refund recorded and the tenant ledger closed.");
  }

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "held", label: "Held" },
    { id: "due", label: "Due" },
    { id: "settled", label: "Settled" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Sunrise PG · Move-out money</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Deposits & refunds</h1>
        <p className="text-sm text-muted-foreground mt-1">Settle security deposits with dues and damages deducted, before the tenant moves out.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Deposits held</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><ShieldCheck className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(heldTotal)}</div><div className="mt-1.5 text-xs text-muted-foreground">Across active tenants</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Refunds due</div><div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center"><HandCoins className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(dueTotal)}</div><div className="mt-1.5 text-xs text-amber-700">Payable after deductions</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Settled</div><div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 grid place-items-center"><CheckCircle2 className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{settledTotal}</div><div className="mt-1.5 text-xs text-emerald-700">Closed this month</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Deposit ledger</CardTitle>
          <p className="text-sm text-muted-foreground">Refund = deposit − unpaid rent − electricity − damages.</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={cn("h-8 rounded-lg border px-3 text-xs font-medium", filter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{f.label}</button>
            ))}
          </div>
          {message && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</div>}
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Tenant</th>
                  <th className="py-2 pr-3 font-medium">Room</th>
                  <th className="py-2 pr-3 font-medium">Move-out</th>
                  <th className="py-2 pr-3 font-medium">Deposit</th>
                  <th className="py-2 pr-3 font-medium">Unpaid rent</th>
                  <th className="py-2 pr-3 font-medium">Electricity</th>
                  <th className="py-2 pr-3 font-medium">Damage</th>
                  <th className="py-2 pr-3 font-medium">Refund</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-3 pr-3">
                      <div className="font-medium">{r.tenant}</div>
                      <div className="text-xs text-muted-foreground">{r.noticeGiven ? "Notice given" : "No notice on file"}</div>
                    </td>
                    <td className="py-3 pr-3">{r.room} · {r.bed}</td>
                    <td className="py-3 pr-3">{shortDate(r.moveOut)}</td>
                    <td className="py-3 pr-3">{inr(r.deposit)}</td>
                    <td className={cn("py-3 pr-3", r.unpaidRent > 0 && "text-rose-600 font-medium")}>{r.unpaidRent > 0 ? `− ${inr(r.unpaidRent)}` : "—"}</td>
                    <td className={cn("py-3 pr-3", r.unpaidElectricity > 0 && "text-rose-600 font-medium")}>{r.unpaidElectricity > 0 ? `− ${inr(r.unpaidElectricity)}` : "—"}</td>
                    <td className={cn("py-3 pr-3", r.damage > 0 && "text-rose-600 font-medium")}>{r.damage > 0 ? `− ${inr(r.damage)}` : "—"}</td>
                    <td className={cn("py-3 pr-3 font-semibold", refundOf(r) < 0 ? "text-rose-600" : "text-emerald-700")}>{refundOf(r) < 0 ? `− ${inr(Math.abs(refundOf(r)))}` : inr(refundOf(r))}</td>
                    <td className="py-3 pr-3">{r.status === "settled" ? <Badge variant="low" size="sm">Settled</Badge> : r.status === "due" ? <Badge variant="medium" size="sm">Due</Badge> : <Badge variant="secondary" size="sm">Held</Badge>}</td>
                    <td className="py-3">
                      {r.status !== "settled" ? (
                        <button onClick={() => settle(r.id)} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground inline-flex items-center gap-1"><MinusCircle className="h-3.5 w-3.5" /> Settle</button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && <tr><td colSpan={10} className="py-8 text-center text-sm text-muted-foreground">No deposits in this view.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
