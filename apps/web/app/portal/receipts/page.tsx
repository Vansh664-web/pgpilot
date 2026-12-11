"use client";

import { useMemo, useState } from "react";
import { Download, ReceiptText } from "lucide-react";
import { cn } from "@/lib/utils";

type Receipt = {
  id: string;
  month: string;
  rent: number;
  electricity: number;
  total: number;
  paidOn: string;
  mode: "UPI" | "Cash" | "Bank transfer";
  status: "paid" | "pending";
};

const receipts: Receipt[] = [
  { id: "RCPT-DEC-101", month: "December 2026", rent: 8000, electricity: 420, total: 8420, paidOn: "2026-12-05", mode: "UPI", status: "paid" },
  { id: "RCPT-NOV-101", month: "November 2026", rent: 8000, electricity: 395, total: 8395, paidOn: "2026-11-04", mode: "UPI", status: "paid" },
  { id: "RCPT-OCT-101", month: "October 2026", rent: 8000, electricity: 510, total: 8510, paidOn: "2026-10-06", mode: "UPI", status: "paid" },
  { id: "RCPT-SEP-101", month: "September 2026", rent: 8000, electricity: 380, total: 8380, paidOn: "2026-09-03", mode: "Cash", status: "paid" },
];

export default function PortalReceiptsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const totals = useMemo(() => ({
    paid: receipts.filter((r) => r.status === "paid").reduce((s, r) => s + r.total, 0),
    count: receipts.filter((r) => r.status === "paid").length,
  }), []);

  function download(r: Receipt) {
    const rows = [
      ["PGPilot rent receipt"],
      ["Receipt", r.id],
      ["Month", r.month],
      ["Rent", String(r.rent)],
      ["Electricity", String(r.electricity)],
      ["Total", String(r.total)],
      ["Paid on", r.paidOn],
      ["Mode", r.mode],
    ];
    const csv = rows.map((row) => row.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Rent receipts</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every verified payment, downloadable for HR or reimbursement.</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Paid this year</div>
          <div className="mt-1.5 text-xl font-semibold">₹{totals.paid.toLocaleString("en-IN")}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Receipts</div>
          <div className="mt-1.5 text-xl font-semibold">{totals.count}</div>
        </div>
      </div>

      <div className="space-y-2.5">
        {receipts.map((r) => {
          const open = selected === r.id;
          return (
            <div key={r.id} className="rounded-2xl border border-border bg-card">
              <button onClick={() => setSelected(open ? null : r.id)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary"><ReceiptText className="h-4 w-4" /></span>
                  <div>
                    <div className="text-sm font-medium">{r.month}</div>
                    <div className="text-[11px] text-muted-foreground">{r.id} · {r.mode} · {r.paidOn}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">₹{r.total.toLocaleString("en-IN")}</div>
                  <div className="text-[11px] text-emerald-700">Paid</div>
                </div>
              </button>
              {open && (
                <div className="border-t border-border p-4 pt-3">
                  <div className="space-y-1.5 text-sm">
                    <Row label="Rent" value={`₹${r.rent.toLocaleString("en-IN")}`} />
                    <Row label="Electricity" value={`₹${r.electricity.toLocaleString("en-IN")}`} />
                    <div className="border-t border-border pt-1.5"><Row label="Total paid" value={`₹${r.total.toLocaleString("en-IN")}`} bold /></div>
                  </div>
                  <button onClick={() => download(r)} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium hover:bg-secondary">
                    <Download className="h-3.5 w-3.5" /> Download receipt
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return <div className="flex items-center justify-between"><span className={cn("text-muted-foreground", bold && "font-medium text-foreground")}>{label}</span><span className={cn(bold && "font-semibold")}>{value}</span></div>;
}
