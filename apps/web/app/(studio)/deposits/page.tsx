import type { DepositSettlement } from "@/lib/types";
"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, HandCoins, MinusCircle, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listDepositSettlements, createSettlement } from "@/lib/data";
import { depositRefund } from "@/lib/billing";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Filter = "all" | "held" | "due" | "settled";

export default function DepositsPage() {
  const { propertyId } = useProperty();
  const [rows, setRows] = useState<DepositSettlement[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!propertyId) { setLoading(false); return; }
    setLoading(true);
    try {
      const data = await listDepositSettlements(propertyId);
      setRows(data);
    } catch (e) {
      console.error(e);
      setRows([]);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [propertyId]);

  const refundOf = (r: DepositSettlement) => depositRefund({ deposit: r.security_deposit, unpaidRent: r.unpaid_rent, unpaidElectricity: r.unpaid_electricity, damage: r.damage_deduction });
  const heldTotal = rows.filter((r) => r.status !== "settled").reduce((s, r) => s + r.security_deposit, 0);
  const dueTotal = rows.filter((r) => r.status === "due").reduce((s, r) => s + Math.max(refundOf(r), 0), 0);
  const settledTotal = rows.filter((r) => r.status === "settled").length;
  const visible = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  async function settle(id: string) {
    setMessage("Settling...");
    try {
      const row = rows.find(r => r.id === id) as DepositSettlement | undefined; if (!row) return; const { id, created_at, ...rest } = row; await createSettlement({ ...rest, status: "settled" });
      setMessage("Deposit settled. Refund recorded and the tenant ledger closed.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to settle"); }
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
        <p className="text-sm text-muted-foreground">Move-out money</p>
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
          {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div> : (
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Tenant</th>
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
                        <div className="font-medium">{r.tenant_id.slice(0,8)}</div>
                        <div className="text-xs text-muted-foreground">{r.notice_given ? "Notice given" : "No notice on file"}</div>
                      </td>
                      <td className="py-3 pr-3">{shortDate(r.move_out_date)}</td>
                      <td className="py-3 pr-3">{inr(r.security_deposit)}</td>
                      <td className={cn("py-3 pr-3", r.unpaid_rent > 0 && "text-rose-600 font-medium")}>{r.unpaid_rent > 0 ? `− ${inr(r.unpaid_rent)}` : "—"}</td>
                      <td className={cn("py-3 pr-3", r.unpaid_electricity > 0 && "text-rose-600 font-medium")}>{r.unpaid_electricity > 0 ? `− ${inr(r.unpaid_electricity)}` : "—"}</td>
                      <td className={cn("py-3 pr-3", r.damage_deduction > 0 && "text-rose-600 font-medium")}>{r.damage_deduction > 0 ? `− ${inr(r.damage_deduction)}` : "—"}</td>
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
                  {visible.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-sm text-muted-foreground">No deposits in this view.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
