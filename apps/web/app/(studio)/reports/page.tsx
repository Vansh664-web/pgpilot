"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProperty } from "../property-context";
import { getDashboardData } from "@/lib/data";
import type { Tenant, Payment, Expense, Bed, Room } from "@/lib/types";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, PieChart, Pie, Cell } from "recharts";

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

type Tab = "overview" | "pnl" | "cashflow" | "outstanding" | "occupancy";

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "pnl", label: "Profit & loss" },
  { id: "cashflow", label: "Cash flow" },
  { id: "outstanding", label: "Outstanding" },
  { id: "occupancy", label: "Occupancy" },
];

export default function ReportsPage() {
  const { propertyId, properties, role } = useProperty();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const property = properties.find(p=>p.id===propertyId);

  useEffect(() => { if (propertyId) getDashboardData(propertyId).then(d=>{ setTenants(d.tenants); setPayments(d.payments); setExpenses(d.expenses); setBeds(d.beds); setRooms(d.rooms); }); }, [propertyId]);

  const month = "2026-12-01";
  const monthPayments = payments.filter(p=>p.month===month);
  const collected = monthPayments.reduce((s,p)=>s+Number(p.amount_paid||0),0);
  const expenseTotal = expenses.reduce((s,e)=>s+Number(e.amount||0),0);
  const chartData = [{ name: "Dec 2026", Revenue: collected, Expenses: expenseTotal }];

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) map.set(e.category, (map.get(e.category) || 0) + Number(e.amount || 0));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const outstandingRows = useMemo(() => {
    return tenants.filter(t => t.status !== "past").map(t => {
      const p = monthPayments.find(x => x.tenant_id === t.id);
      const due = Number(p?.amount_due ?? t.monthly_rent);
      const paid = Number(p?.amount_paid ?? 0);
      const bed = beds.find(b => b.id === t.bed_id);
      const room = bed ? rooms.find(r => r.id === bed.room_id) : null;
      return { tenant: t.full_name, room: room?.name || "—", bed: bed?.label || "—", due, paid, balance: Math.max(due - paid, 0) };
    }).filter(r => r.balance > 0);
  }, [tenants, monthPayments, beds, rooms]);

  const outstandingTotal = outstandingRows.reduce((s, r) => s + r.balance, 0);

  const occupancy = useMemo(() => {
    const total = beds.length;
    const occupied = beds.filter(b => b.status === "occupied").length;
    const notice = beds.filter(b => b.status === "notice").length;
    const vacant = beds.filter(b => b.status === "vacant").length;
    const reserved = beds.filter(b => b.status === "reserved").length;
    return { total, occupied, notice, vacant, reserved, pct: total ? Math.round(((occupied + notice) / total) * 100) : 0 };
  }, [beds]);

  const cashData = useMemo(() => [
    { name: "Jul", In: 62000, Out: 28000 },
    { name: "Aug", In: 67500, Out: 30500 },
    { name: "Sep", In: 64000, Out: 27000 },
    { name: "Oct", In: 71000, Out: 33000 },
    { name: "Nov", In: 69500, Out: 29500 },
    { name: "Dec", In: collected, Out: expenseTotal },
  ], [collected, expenseTotal]);

  function exportRentRegister() {
    const rows = [["Tenant","Phone","Room","Bed","Rent","Electricity","Total Due","Paid","Status","Month"]];
    for (const t of tenants.filter(x=>x.status!=='past')) {
      const p = monthPayments.find(x=>x.tenant_id===t.id);
      const bed = beds.find(b=>b.id===t.bed_id);
      const room = bed ? rooms.find(r=>r.id===bed.room_id) : null;
      const elec = Number(p?.electricity_amount ?? 0);
      const total = Number(p?.amount_due ?? t.monthly_rent);
      rows.push([t.full_name, t.phone||"", room?.name||"", bed?.label||"", String(total-elec), String(elec), String(total), String(p?.amount_paid ?? 0), p?.status || "pending", "Dec 2026"]);
    }
    downloadCsv("rent-register-dec-2026.csv", rows);
  }
  function exportExpenses() {
    const rows = [["Date","Category","Note","Amount"]];
    for (const e of expenses) rows.push([e.incurred_on, e.category, e.note||"", String(e.amount)]);
    downloadCsv("expenses.csv", rows);
  }
  function exportPoliceList() {
    const rows = [["Name","Father Name","Permanent Address","Aadhaar Number","Phone","Room","Bed","Move-in Date"]];
    for (const t of tenants.filter(x=>x.status!=='past')) {
      const bed = beds.find(b=>b.id===t.bed_id);
      const room = bed ? rooms.find(r=>r.id===bed.room_id) : null;
      rows.push([t.full_name, t.father_name||"", t.permanent_address||"", t.aadhaar_number || t.id_proof_number || "", t.phone||"", room?.name||"", bed?.label||"", t.move_in_date||""]);
    }
    downloadCsv("police-verification-list.csv", rows);
  }
  function exportOutstanding() {
    const rows = [["Tenant","Room","Bed","Due","Paid","Balance"]];
    for (const r of outstandingRows) rows.push([r.tenant, r.room, r.bed, String(r.due), String(r.paid), String(r.balance)]);
    downloadCsv("outstanding.csv", rows);
  }

  if (role !== "owner") {
    return <div className="space-y-4"><h1 className="text-2xl font-semibold tracking-tight">Reports</h1><div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Reports and exports are available to owners only.</div></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{property?.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Reports</h1>
        <p className="text-sm text-muted-foreground mt-1">Financial health, cash movement, dues and occupancy for December 2026.</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn("h-9 rounded-lg px-3.5 text-sm font-medium transition-colors", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>{t.label}</button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Revenue (Dec)</div><div className="mt-2 text-2xl font-semibold">{inr(collected)}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Expenses</div><div className="mt-2 text-2xl font-semibold">{inr(expenseTotal)}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Net</div><div className="mt-2 text-2xl font-semibold text-emerald-700">{inr(collected-expenseTotal)}</div></CardContent></Card>
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Revenue vs expenses</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ left: 10, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="Revenue" fill="#4f6ef7" radius={[6,6,0,0]} />
                  <Bar dataKey="Expenses" fill="#f59e0b" radius={[6,6,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Exports</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <button onClick={exportRentRegister} className="h-10 px-4 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary">Export rent register (CSV)</button>
              <button onClick={exportExpenses} className="h-10 px-4 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary">Export expense sheet (CSV)</button>
              <button onClick={exportPoliceList} className="h-10 px-4 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary">Export police verification list (CSV)</button>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "pnl" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Total income</div><div className="mt-2 text-2xl font-semibold">{inr(collected)}</div><div className="mt-1 text-xs text-muted-foreground">Rent + electricity collected</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Total expenses</div><div className="mt-2 text-2xl font-semibold">{inr(expenseTotal)}</div><div className="mt-1 text-xs text-muted-foreground">{byCategory.length} categories</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Net profit</div><div className={cn("mt-2 text-2xl font-semibold", collected - expenseTotal >= 0 ? "text-emerald-700" : "text-rose-600")}>{inr(collected - expenseTotal)}</div><div className="mt-1 text-xs text-muted-foreground">Margin {collected ? Math.round(((collected - expenseTotal) / collected) * 100) : 0}%</div></CardContent></Card>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Expenses by category</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                      {byCategory.map((_, i) => <Cell key={i} fill={["#4f6ef7","#f59e0b","#10b981","#8b5cf6","#ef4444","#64748b"][i % 6]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => inr(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Category breakdown</CardTitle></CardHeader>
              <CardContent className="pt-0 space-y-2.5">
                {byCategory.map((c) => (
                  <div key={c.name} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                    <span className="capitalize">{c.name}</span>
                    <span className="font-medium">{inr(c.value)}</span>
                  </div>
                ))}
                {byCategory.length === 0 && <div className="py-6 text-center text-sm text-muted-foreground">No expenses recorded this month.</div>}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {tab === "cashflow" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Cash in (Dec)</div><div className="mt-2 text-2xl font-semibold text-emerald-700">{inr(collected)}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Cash out (Dec)</div><div className="mt-2 text-2xl font-semibold">{inr(expenseTotal)}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Net movement</div><div className={cn("mt-2 text-2xl font-semibold", collected - expenseTotal >= 0 ? "text-emerald-700" : "text-rose-600")}>{inr(collected - expenseTotal)}</div></CardContent></Card>
          </div>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Six-month cash flow</CardTitle></CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cashData} margin={{ left: 10, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v) => inr(Number(v))} />
                  <Line type="monotone" dataKey="In" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Out" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "outstanding" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Outstanding rent · December</CardTitle>
            <p className="text-sm text-muted-foreground">{outstandingRows.length} tenants owe {inr(outstandingTotal)} in total.</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="mb-3">
              <button onClick={exportOutstanding} className="h-9 rounded-lg border border-border px-3 text-xs font-medium hover:bg-secondary">Export outstanding (CSV)</button>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr><th className="py-2 pr-3 font-medium">Tenant</th><th className="py-2 pr-3 font-medium">Room</th><th className="py-2 pr-3 font-medium">Due</th><th className="py-2 pr-3 font-medium">Paid</th><th className="py-2 font-medium">Balance</th></tr>
                </thead>
                <tbody>
                  {outstandingRows.map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-3 pr-3 font-medium">{r.tenant}</td>
                      <td className="py-3 pr-3">{r.room} · {r.bed}</td>
                      <td className="py-3 pr-3">{inr(r.due)}</td>
                      <td className="py-3 pr-3">{inr(r.paid)}</td>
                      <td className="py-3 text-rose-600 font-semibold">{inr(r.balance)}</td>
                    </tr>
                  ))}
                  {outstandingRows.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No outstanding dues. Everyone is paid up.</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "occupancy" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Beds</div><div className="mt-2 text-2xl font-semibold">{occupancy.total}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Occupied</div><div className="mt-2 text-2xl font-semibold">{occupancy.occupied}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Vacant</div><div className="mt-2 text-2xl font-semibold">{occupancy.vacant}</div></CardContent></Card>
            <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">Occupancy rate</div><div className="mt-2 text-2xl font-semibold">{occupancy.pct}%</div></CardContent></Card>
          </div>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Bed status</CardTitle></CardHeader>
            <CardContent className="pt-0 space-y-3">
              {[
                { label: "Occupied", count: occupancy.occupied, fill: "#10b981" },
                { label: "On notice", count: occupancy.notice, fill: "#f59e0b" },
                { label: "Reserved", count: occupancy.reserved, fill: "#4f6ef7" },
                { label: "Vacant", count: occupancy.vacant, fill: "#cbd5e1" },
              ].map((row) => (
                <div key={row.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: row.fill }} /> {row.label}</span>
                    <span className="text-muted-foreground">{row.count} of {occupancy.total}</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden"><div className="h-full rounded-full" style={{ width: `${occupancy.total ? (row.count / occupancy.total) * 100 : 0}%`, background: row.fill }} /></div>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
