"use client";
import { useEffect, useState } from "react";
import { getTenantPortalData } from "@/lib/data";
import type { Tenant, Property, Payment } from "@/lib/types";
import { inr, shortDate } from "@/lib/format";

export default function PortalDocumentsPage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => { const id = localStorage.getItem("pgpilot-tenant-id"); if (id) getTenantPortalData(id).then(d=>{ setTenant(d.tenant); setProperty(d.property); setPayments(d.payments); }); }, []);

  function receipt(p: Payment) {
    if (!tenant) return;
    const win = window.open("", "_blank", "width=720,height=800");
    if (!win) return;
    const receiptNo = p.receipt_number || `RCP-${p.id.slice(0,6).toUpperCase()}`;
    win.document.write(`<!doctype html><html><head><title>Receipt ${receiptNo}</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#111}table{width:100%;border-collapse:collapse;margin-top:20px}td{padding:10px 0;border-bottom:1px solid #eee}</style></head><body>
      <h1>${property?.name || 'PGPilot'}</h1><p>Rent Receipt · ${receiptNo}</p>
      <table>
        <tr><td>Tenant</td><td><b>${tenant.full_name}</b></td></tr>
        <tr><td>Month</td><td>${shortDate(p.month)}</td></tr>
        <tr><td>Amount</td><td><b>${inr(Number(p.amount_paid || p.amount_due))}</b></td></tr>
        <tr><td>Mode</td><td>${(p.mode||'').toUpperCase() || '—'}</td></tr>
        <tr><td>Status</td><td>${p.status}</td></tr>
      </table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Documents</h1>
        <p className="text-sm text-muted-foreground mt-1">Receipts, KYC and rental agreement.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="text-sm font-medium">KYC status</div>
        <div className="text-sm">{tenant?.id_proof_type || "Aadhaar"}: {tenant?.aadhaar_number || tenant?.id_proof_number || "—"}</div>
        <div className={`text-xs inline-flex px-2 py-1 rounded-full ${tenant?.kyc_status === 'verified' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{tenant?.kyc_status === 'verified' ? 'Verified' : 'Pending verification'}</div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="text-sm font-medium">Rental agreement</div>
        {tenant?.agreement_url ? <a href={tenant.agreement_url} target="_blank" className="text-sm text-primary underline">View / download agreement</a> : <div className="text-sm text-muted-foreground">No agreement uploaded yet.</div>}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="text-sm font-medium">Rent receipts</div>
        {payments.filter(p=>p.status==='paid').length === 0 && <div className="text-sm text-muted-foreground">No paid receipts yet.</div>}
        {payments.filter(p=>p.status==='paid').map(p => (
          <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
            <div>
              <div className="text-sm font-medium">{shortDate(p.month)}</div>
              <div className="text-xs text-muted-foreground">{inr(Number(p.amount_paid))} · {(p.mode||'').toUpperCase()}</div>
            </div>
            <button onClick={()=>receipt(p)} className="h-8 px-3 rounded-lg border border-border text-xs font-medium">Download</button>
          </div>
        ))}
      </div>
    </div>
  );
}
