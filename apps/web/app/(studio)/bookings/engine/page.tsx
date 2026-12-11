"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../../property-context";

type Bed = {
  id: string;
  room: string;
  label: string;
  rent: number;
  deposit: number;
  available: boolean;
  heldUntil?: string | null;
};

type Booking = {
  id: string;
  status: "pending" | "approved" | "rejected" | "confirmed" | "completed" | string;
  expiresAt: string | null;
  rent: number;
  deposit: number;
  name: string;
  bedLabel: string;
  preview: boolean;
  paymentUrl?: string | null;
  settlement?: { deposit: number; unpaid_rent: number; damage_deduction: number; refund: number } | null;
};

const DEMO_BEDS: Bed[] = [
  { id: "demo-bed-101a", room: "101", label: "A", rent: 8000, deposit: 8000, available: true },
  { id: "demo-bed-101b", room: "101", label: "B", rent: 8000, deposit: 8000, available: false },
  { id: "demo-bed-102a", room: "102", label: "A", rent: 7500, deposit: 7500, available: true },
  { id: "demo-bed-201a", room: "201", label: "A", rent: 8500, deposit: 8500, available: false, heldUntil: "2026-12-11T18:40:00Z" },
  { id: "demo-bed-201b", room: "201", label: "B", rent: 8500, deposit: 8500, available: true },
  { id: "demo-bed-202a", room: "202", label: "A", rent: 7500, deposit: 7500, available: true },
];

const PIPELINE = [
  { key: "requested", label: "Request sent" },
  { key: "approved", label: "Owner approved" },
  { key: "confirmed", label: "Payment verified" },
  { key: "checked_in", label: "Checked in" },
  { key: "checked_out", label: "Checked out + deposit settled" },
];

export default function BookingEnginePage() {
  const { properties, propertyId } = useProperty();
  const property = properties.find((p) => p.id === propertyId);

  const [beds, setBeds] = useState<Bed[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewData, setPreviewData] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", moveIn: "2026-12-15" });
  const [booking, setBooking] = useState<Booking | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/bookings/availability?propertyId=${encodeURIComponent(propertyId)}`)
      .then(async (res) => {
        if (res.status === 503) {
          if (!cancelled) {
            setBeds(DEMO_BEDS);
            setPreviewData(true);
          }
          return;
        }
        const data = (await res.json()) as { beds?: Bed[]; error?: string };
        if (!cancelled) {
          setBeds(data.beds || []);
          setPreviewData(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBeds(DEMO_BEDS);
          setPreviewData(true);
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const selectedBed = useMemo(() => beds.find((b) => b.id === selected) || null, [beds, selected]);
  const remaining = booking?.expiresAt ? Math.max(0, new Date(booking.expiresAt).getTime() - now) : 0;

  function countdown(ms: number): string {
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  async function authHeader(): Promise<Record<string, string>> {
    const { data } = await supabaseBrowser.auth.getSession();
    const token = data.session?.access_token;
    return token ? { authorization: `Bearer ${token}` } : {};
  }

  async function requestBooking() {
    if (!propertyId || !selectedBed || !form.name.trim() || previewData) {
      if (previewData) setMessage("Preview beds cannot create a live booking. Connect the database first.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/bookings/request", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          propertyId,
          bedId: selectedBed.id,
          fullName: form.name.trim(),
          phone: form.phone.trim(),
          moveIn: form.moveIn,
          months: 6,
        }),
      });
      const data = (await res.json()) as {
        booking?: { id: string; status: string; expiresAt: string; rent: number; deposit: number };
        error?: string;
      };
      if (!res.ok || !data.booking) {
        setMessage(data.error || "Could not create the booking.");
        return;
      }
      setBooking({
        id: data.booking.id,
        status: data.booking.status,
        expiresAt: data.booking.expiresAt,
        rent: data.booking.rent,
        deposit: data.booking.deposit,
        name: form.name.trim(),
        bedLabel: `${selectedBed.room}, bed ${selectedBed.label}`,
        preview: false,
      });
      setBeds((prev) => prev.map((b) => (b.id === selectedBed.id ? { ...b, available: false } : b)));
      setMessage("Bed held for 30 minutes. Waiting for the owner.");
    } catch {
      setMessage("Network error. The bed was not reserved.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(approve: boolean) {
    if (!booking || booking.preview) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ approve }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(data.error || "Could not update the booking.");
        return;
      }
      setBooking({ ...booking, status: approve ? "approved" : "rejected" });
      setMessage(approve ? "Approved. The bed is held for 2 hours while payment comes in." : "Rejected. The bed is free again.");
    } finally {
      setBusy(false);
    }
  }

  async function paymentLink() {
    if (!booking || booking.preview) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/payment-link`, {
        method: "POST",
        headers: await authHeader(),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setMessage(data.error || "Could not create the payment link.");
        return;
      }
      setBooking({ ...booking, paymentUrl: data.url });
      setMessage("Payment link ready. The bank verifies the payment before the booking confirms.");
    } finally {
      setBusy(false);
    }
  }

  async function checkIn() {
    if (!booking || booking.preview) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/checkin`, {
        method: "POST",
        headers: await authHeader(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(data.error || "Check-in failed.");
        return;
      }
      setBooking({ ...booking, status: "checked_in", expiresAt: null });
      setMessage("Checked in. The stay is active and the first rent invoice is generated.");
    } finally {
      setBusy(false);
    }
  }

  async function checkOut() {
    if (!booking || booking.preview) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ damageDeduction: 0, notes: "Standard check-out" }),
      });
      const data = (await res.json()) as {
        settlement?: { deposit: number; unpaid_rent: number; damage_deduction: number; refund: number };
        error?: string;
      };
      if (!res.ok || !data.settlement) {
        setMessage(data.error || "Check-out failed.");
        return;
      }
      setBooking({ ...booking, status: "checked_out", expiresAt: null, settlement: data.settlement });
      setMessage(`Checked out. Refund ₹${data.settlement.refund.toLocaleString("en-IN")} recorded in the deposit ledger.`);
      setBeds((prev) => prev.map((b) => (b.id === selected ? { ...b, available: true } : b)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link href="/bookings" className="-mx-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-6">
          <ArrowLeft className="h-3.5 w-3.5" /> Bookings & visits
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Booking engine</h1>
          {previewData ? <Badge variant="medium" size="sm">Preview data</Badge> : <Badge variant="low" size="sm">Live inventory</Badge>}
        </div>
      </div>

      {previewData && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          Sample beds. Connect the database for live inventory.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle>Availability</CardTitle>
                <span className="text-xs text-muted-foreground">{beds.filter((b) => b.available).length} free of {beds.length}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading && <p className="py-4 text-sm text-muted-foreground">Checking beds…</p>}
              {!loading && beds.length === 0 && (
                <p className="py-4 text-sm text-muted-foreground">No beds found for this property.</p>
              )}
              {beds.map((bed) => {
                const active = selected === bed.id;
                const heldMs = bed.heldUntil ? new Date(bed.heldUntil).getTime() - now : 0;
                return (
                  <button
                    key={bed.id}
                    onClick={() => bed.available && setSelected(bed.id)}
                    disabled={!bed.available}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
                      active ? "border-primary bg-primary/5" : "border-border bg-background hover:border-primary/40",
                      !bed.available && "cursor-not-allowed opacity-60"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground">
                        <BedDouble className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-medium">Room {bed.room}, bed {bed.label}</div>
                        <div className="text-[11px] text-muted-foreground">{inr(bed.rent)}/month, deposit {inr(bed.deposit)}</div>
                      </div>
                    </div>
                    <span className={cn("text-[11px] font-medium", bed.available ? "text-emerald-700" : "text-muted-foreground")}>
                      {bed.available ? "Free" : heldMs > 0 ? `Held ${countdown(heldMs)}` : "Occupied"}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>New booking request</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <label className="text-xs text-muted-foreground">
                Full name
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground" placeholder="Applicant name" />
              </label>
              <label className="text-xs text-muted-foreground">
                Phone
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground" placeholder="10-digit mobile" />
              </label>
              <label className="text-xs text-muted-foreground">
                Move-in
                <input type="date" value={form.moveIn} onChange={(e) => setForm({ ...form, moveIn: e.target.value })} className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground" />
              </label>
              <div className="flex items-end justify-between gap-2">
                <div className="text-xs text-muted-foreground">
                  Selected bed
                  <div className="mt-1 text-sm font-medium text-foreground">{selectedBed ? `Room ${selectedBed.room}, bed ${selectedBed.label}` : "Pick a free bed"}</div>
                </div>
                <button
                  onClick={() => void requestBooking()}
                  disabled={!selectedBed || !form.name.trim() || busy || previewData}
                  className="h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  {busy ? "Reserving…" : "Request bed"}
                </button>
              </div>
              {message && <p className="md:col-span-2 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">{message}</p>}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>This booking</CardTitle>
                {booking && <Badge variant={booking.status === "rejected" ? "high" : booking.status === "pending" ? "medium" : "low"} size="sm">{booking.status.replace("_", " ")}</Badge>}
              </div>
            </CardHeader>
            <CardContent>
              {!booking && (
                <div className="py-6 text-center">
                  <ShieldCheck className="mx-auto h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">No active booking</p>
                  <p className="mx-auto mt-1 max-w-[220px] text-xs text-muted-foreground">Pick a free bed to start.</p>
                </div>
              )}

              {booking && (
                <div className="space-y-4">
                  <div>
                    <div className="text-sm font-semibold">{booking.name}</div>
                    <div className="text-xs text-muted-foreground">Room {booking.bedLabel}, {inr(booking.rent)}/month, deposit {inr(booking.deposit)}</div>
                    <div className="mt-1 font-mono text-[10px] text-muted-foreground">{booking.id}</div>
                  </div>

                  {booking.expiresAt && remaining > 0 && (
                    <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <Clock className="h-3.5 w-3.5" /> Hold expires in {countdown(remaining)}
                    </div>
                  )}

                  <ol className="space-y-2.5">
                    {PIPELINE.map((step, index) => {
                      const done =
                        booking.status === "checked_out" ||
                        (booking.status === "checked_in" && index <= 3) ||
                        (booking.status === "confirmed" && index <= 2) ||
                        (booking.status === "approved" && index <= 1) ||
                        (booking.status === "pending" && index === 0);
                      return (
                        <li key={step.key} className="flex items-start gap-2.5 text-xs">
                          {done ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />}
                          <span className={done ? "text-foreground" : "text-muted-foreground"}>{step.label}</span>
                        </li>
                      );
                    })}
                  </ol>

                  {booking.settlement && (
                    <div className="rounded-xl border border-border p-3 text-xs">
                      <div className="flex justify-between"><span className="text-muted-foreground">Deposit</span><span>{inr(booking.settlement.deposit)}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Unpaid rent</span><span>−{inr(booking.settlement.unpaid_rent)}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Damage</span><span>−{inr(booking.settlement.damage_deduction)}</span></div>
                      <div className="mt-1 flex justify-between border-t border-border pt-1 font-semibold"><span>Refund</span><span>{inr(booking.settlement.refund)}</span></div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {booking.status === "pending" && (
                      <>
                        <button onClick={() => void decide(true)} disabled={busy || booking.preview} className="h-9 flex-1 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50">Approve</button>
                        <button onClick={() => void decide(false)} disabled={busy || booking.preview} className="h-9 flex-1 rounded-lg border border-border px-3 text-xs font-medium disabled:opacity-50">Decline</button>
                      </>
                    )}
                    {booking.status === "approved" && (
                      <>
                        <button onClick={() => void paymentLink()} disabled={busy || booking.preview} className="h-9 flex-1 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50">Payment link</button>
                        {booking.paymentUrl && (
                          <a href={booking.paymentUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-medium">
                            Open <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </>
                    )}
                    {booking.status === "confirmed" && (
                      <button onClick={() => void checkIn()} disabled={busy || booking.preview} className="h-9 flex-1 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50">Check in</button>
                    )}
                    {["checked_in", "confirmed"].includes(booking.status) && (
                      <button onClick={() => void checkOut()} disabled={busy || booking.preview} className="h-9 flex-1 rounded-lg border border-border px-3 text-xs font-medium disabled:opacity-50">Check out</button>
                    )}
                    {booking.status === "rejected" && (
                      <button onClick={() => { setBooking(null); setMessage(null); }} className="h-9 flex-1 rounded-lg border border-border px-3 text-xs font-medium">Start over</button>
                    )}
                  </div>

                  {booking.preview && (
                    <p className="text-[11px] text-muted-foreground">Preview booking — no database writes.</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-border bg-card p-4 text-[11px] leading-relaxed text-muted-foreground">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground"><ShieldCheck className="h-3.5 w-3.5" /> How the engine stays safe</div>
            A bed locks while a request is open, holds expire on their own, the bank confirms every payment, and a retry never double-books.
          </div>
        </div>
      </div>
    </div>
  );
}
