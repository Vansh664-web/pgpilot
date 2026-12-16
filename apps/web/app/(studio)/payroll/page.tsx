"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Check, Truck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listStaffMembers, listSalaries, createSalary, updateSalary, listVendors, createVendor, updateVendor } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Tab = "salaries" | "vendors";

export default function PayrollPage() {
  const { propertyId, properties, role } = useProperty();
  const [tab, setTab] = useState<Tab>("salaries");
  const [staff, setStaff] = useState<{id:string; name:string; role:string}[]>([]);
  const [salaries, setSalaries] = useState<{id:string; staff_id:string; month:string; amount:number; status:"paid"|"pending"; created_at:string}[]>([]);
  const [vendors, setVendors] = useState<{id:string; name:string; phone:string|null; monthly_spend:number; status:"active"|"paused"; category:string}[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [salaryForm, setSalaryForm] = useState({ staff_id: "", month: "2026-12", amount: 0, status: "pending" as "paid"|"pending" });
  const [vendorForm, setVendorForm] = useState({ name: "", category: "Food & dairy", phone: "", monthly_spend: 0, status: "active" as "active"|"paused" });
  const [saving, setSaving] = useState<string | null>(null);
  const property = properties.find(p=>p.id===propertyId);
  const orgId = property?.organization_id || "";

  async function load() {
    if (!propertyId) return;
    const [s, v] = await Promise.all([
      listStaffMembers(propertyId),
      listVendors(orgId)
    ]);
    setStaff(s.filter(m => m.role !== 'owner').map(m => ({ id: m.id, name: m.name, role: m.role })));
    setVendors(v);
    // Load salaries for staff
    const all: {id:string; staff_id:string; month:string; amount:number; status:"paid"|"pending"; created_at:string}[] = [];
    for (const m of s.filter(m => m.role !== 'owner')) {
      const sal = await listSalaries(m.id);
      all.push(...sal as any[]);
    }
    setSalaries(all);
  }
  useEffect(() => { load(); }, [propertyId]);

  const payrollTotal = staff.reduce((sum, m) => {
    const sal = salaries.find(x => x.staff_id === m.id && x.month === "2026-12");
    return sum + (sal?.amount || 0);
  }, 0);
  const pendingTotal = staff.reduce((sum, m) => {
    const sal = salaries.find(x => x.staff_id === m.id && x.month === "2026-12");
    return sum + (sal && sal.status === "pending" ? sal.amount : 0);
  }, 0);
  const vendorTotal = vendors.filter((v) => v.status === "active").reduce((s, v) => s + v.monthly_spend, 0);
  const vendorCats = Array.from(new Set(vendors.map((v) => v.category))).length;

  async function addSalary() {
    if (!salaryForm.staff_id || !salaryForm.amount || !orgId) return;
    setSaving("salary");
    try {
      await createSalary({ organization_id: orgId, staff_id: salaryForm.staff_id, month: salaryForm.month, amount: salaryForm.amount, status: salaryForm.status });
      setMessage("Salary record added.");
      setSalaryForm({ staff_id: "", month: "2026-12", amount: 0, status: "pending" });
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to add salary"); }
    finally { setSaving(null); }
  }

  async function paySalary(id: string) {
    setSaving(id);
    try {
      await updateSalary(id, { status: "paid" });
      setMessage("Salary marked paid and recorded in December expenses.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to mark paid"); }
    finally { setSaving(null); }
  }

  async function addVendor() {
    if (!vendorForm.name.trim() || !vendorForm.monthly_spend || !orgId) return;
    setSaving("vendor");
    try {
      await createVendor({ ...vendorForm, organization_id: orgId });
      setMessage("Vendor added.");
      setVendorForm({ name: "", category: "Food & dairy", phone: "", monthly_spend: 0, status: "active" });
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to add vendor"); }
    finally { setSaving(null); }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Staff & suppliers</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Payroll & vendors</h1>
        <p className="text-sm text-muted-foreground mt-1">Pay staff salaries on time and keep recurring vendor spend in one ledger.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Monthly payroll</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><Users className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(payrollTotal)}</div><div className="mt-1.5 text-xs text-muted-foreground">{staff.length} staff members</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Pending payouts</div><div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center"><Banknote className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(pendingTotal)}</div><div className="mt-1.5 text-xs text-amber-700">{staff.filter(m => salaries.find(s => s.staff_id === m.id && s.month === "2026-12" && s.status === "pending")).length} salaries pending</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Vendor spend</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><Truck className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{inr(vendorTotal)}</div><div className="mt-1.5 text-xs text-muted-foreground">Across {vendorCats} categories</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {([{ id: "salaries", label: "Salaries" }, { id: "vendors", label: "Vendors" }] as const).map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMessage(null); }} className={cn("h-9 rounded-lg px-4 text-sm font-medium", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>{t.label}</button>
        ))}
      </div>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      {tab === "salaries" ? (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">December payroll</CardTitle>
              <p className="text-sm text-muted-foreground">Marking a salary paid books it under staff expenses for the month.</p>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <Field label="Staff"><select value={salaryForm.staff_id} onChange={e=>setSalaryForm({...salaryForm, staff_id:e.target.value})} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="">Select staff</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}</select></Field>
                <Field label="Month"><input type="month" value={salaryForm.month.slice(0,7)} onChange={e=>setSalaryForm({...salaryForm, month:e.target.value+"-01"})} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <Field label="Amount"><input type="number" value={salaryForm.amount} onChange={e=>setSalaryForm({...salaryForm, amount:Number(e.target.value)})} placeholder="18000" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <div className="flex gap-2">
                  <Field label="Status"><select value={salaryForm.status} onChange={e=>setSalaryForm({...salaryForm, status:e.target.value as any})} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="pending">Pending</option><option value="paid">Paid</option></select></Field>
                  <button onClick={addSalary} disabled={saving==="salary" || !salaryForm.staff_id || !salaryForm.amount} className="mt-5 h-10 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving==="salary"?"Adding...":"Add salary"}</button>
                </div>
              </div>
              <div className="mt-4 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="py-2 pr-3 font-medium">Name</th><th className="py-2 pr-3 font-medium">Role</th><th className="py-2 pr-3 font-medium">Monthly</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 font-medium">Action</th></tr>
                  </thead>
                  <tbody>
                    {staff.map((m) => {
                      const sal = salaries.find(x => x.staff_id === m.id && x.month === "2026-12");
                      return (
                        <tr key={m.id} className="border-b last:border-0">
                          <td className="py-3 pr-3 font-medium">{m.name}</td>
                          <td className="py-3 pr-3 text-muted-foreground">{m.role}</td>
                          <td className="py-3 pr-3">{sal ? inr(sal.amount) : "—"}</td>
                          <td className="py-3 pr-3">{sal?.status === "paid" ? <Badge variant="low" size="sm">Paid</Badge> : sal ? <Badge variant="medium" size="sm">Pending</Badge> : <Badge variant="secondary" size="sm">Not set</Badge>}</td>
                          <td className="py-3">
                            {sal && sal.status === "pending" ? (
                              <button onClick={() => paySalary(sal.id)} disabled={saving===sal.id} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" /> Mark paid</button>
                            ) : sal?.status === "paid" ? (
                              <span className="text-xs text-muted-foreground">Settled</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Add salary record</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Vendors & recurring suppliers</CardTitle>
              <p className="text-sm text-muted-foreground">Monthly spend tracked per supplier; paused vendors are excluded from totals.</p>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <Field label="Vendor name"><input value={vendorForm.name} onChange={e=>setVendorForm({...vendorForm, name:e.target.value})} placeholder="e.g. Agarwal Dairy" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <Field label="Category"><select value={vendorForm.category} onChange={e=>setVendorForm({...vendorForm, category:e.target.value})} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="Food & dairy">Food & dairy</option><option value="Fresh produce">Fresh produce</option><option value="LPG refills">LPG refills</option><option value="Repairs">Repairs</option><option value="Other">Other</option></select></Field>
                <Field label="Monthly spend"><input type="number" value={vendorForm.monthly_spend} onChange={e=>setVendorForm({...vendorForm, monthly_spend:Number(e.target.value)})} placeholder="12000" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <div className="flex gap-2">
                  <Field label="Status"><select value={vendorForm.status} onChange={e=>setVendorForm({...vendorForm, status:e.target.value as any})} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="active">Active</option><option value="paused">Paused</option></select></Field>
                  <button onClick={addVendor} disabled={saving==="vendor" || !vendorForm.name.trim() || !vendorForm.monthly_spend} className="mt-5 h-10 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving==="vendor"?"Adding...":"Add vendor"}</button>
                </div>
              </div>
              <div className="mt-4 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="py-2 pr-3 font-medium">Vendor</th><th className="py-2 pr-3 font-medium">Category</th><th className="py-2 pr-3 font-medium">Phone</th><th className="py-2 pr-3 font-medium">Monthly spend</th><th className="py-2 font-medium">Status</th></tr>
                  </thead>
                  <tbody>
                    {vendors.map((v) => (
                      <tr key={v.id} className="border-b last:border-0">
                        <td className="py-3 pr-3 font-medium">{v.name}</td>
                        <td className="py-3 pr-3 text-muted-foreground">{v.category}</td>
                        <td className="py-3 pr-3">{v.phone || "—"}</td>
                        <td className="py-3 pr-3">{inr(v.monthly_spend)}</td>
                        <td className="py-3">{v.status === "active" ? <Badge variant="low" size="sm">Active</Badge> : <Badge variant="secondary" size="sm">Paused</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
