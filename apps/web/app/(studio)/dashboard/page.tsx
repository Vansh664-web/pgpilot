"use client";

import { useEffect, useMemo, useState } from "react";
import { IndianRupee, DoorOpen, Wrench, X, Phone, MessageCircle, CheckCircle2, ShieldCheck, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDashboardData, upsertPaymentForTenant, listTenantNotices } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Floor, Room, Bed, Tenant, Payment, Ticket, TenantNotice } from "@/lib/types";
import { inr, shortDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type DashData = { floors: Floor[]; rooms: Room[]; beds: Bed[]; tenants: Tenant[]; payments: Payment[]; tickets: Ticket[] };
const empty: DashData = { floors: [], rooms: [], beds: [], tenants: [], payments: [], tickets: [] };

export default function DashboardPage() {
  const { properties, propertyId } = useProperty();
  const [data, setData] = useState<DashData>(empty);
  const [loading, setLoading] = useState(true);
  const [selectedBedId, setSelectedBedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tenantNotices, setTenantNotices] = useState<TenantNotice[]>([]);

  async function refresh(pid: string) {
    if (!pid) { setLoading(false); return; }
    setLoading(true);
    try {
      const [d, n] = await Promise.all([getDashboardData(pid), listTenantNotices(pid)]);
      setData(d); setTenantNotices(n.filter(x=>x.status==='pending'));
    } catch (e) {
      console.error(e);
      setData(empty); setTenantNotices([]);
    }
    finally { setLoading(false); }
  }
  useEffect(() => { if (propertyId) refresh(propertyId); }, [propertyId]);

  const tenantByBed = useMemo(() => {
    const m = new Map<string, Tenant>();
    for (const t of data.tenants) if (t.bed_id && t.status !== "past") m.set(t.bed_id, t);
    return m;
  }, [data.tenants]);

  const currentMonth = "2026-12-01";
  const paymentByTenant = useMemo(() => {
    const m = new Map<string, Payment>();
    for (const p of data.payments) if (p.month === currentMonth) m.set(p.tenant_id, p);
    return m;
  }, [data.payments]);

  const selectedBed = data.beds.find(b => b.id === selectedBedId) || null;
  const selectedRoom = selectedBed ? data.rooms.find(r => r.id === selectedBed.room_id) : null;
  const selectedFloor = selectedRoom ? data.floors.find(f => f.id === selectedRoom.floor_id) : null;
  const selectedTenant = selectedBed ? tenantByBed.get(selectedBed.id) || null : null;
  const selectedPayment = selectedTenant ? paymentByTenant.get(selectedTenant.id) || null : null;

  const totalBeds = data.beds.length;
  const occupiedBeds = data.beds.filter(b => b.status === "occupied" || b.status === "notice").length;
  const occupancyPct = totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const monthPayments = data.payments.filter(p => p.month === currentMonth);
  const collected = monthPayments.reduce((s, p) => s + Number(p.amount_paid || 0), 0);
  const due = monthPayments.reduce((s, p) => s + Number(p.amount_due || 0), 0);
  const pending = Math.max(due - collected, 0);

  async function loadSampleData() {
    setSaving(true);
    try {
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      const ownerKey = user?.id || null;
      if (!ownerKey) throw new Error("Please sign in again.");
      const propertyIdNew = crypto.randomUUID();
      const pRes = await supabase.from("properties").insert({ id: propertyIdNew, name: "Sunrise PG", city: "Agra", address: "Dayalbagh, Agra", owner_key: ownerKey }).select().single();
      if (pRes.error) throw pRes.error;
      const floors = [
        { id: crypto.randomUUID(), property_id: propertyIdNew, name: "Ground Floor", sort_order: 1 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, name: "First Floor", sort_order: 2 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, name: "Second Floor", sort_order: 3 },
      ];
      await supabase.from("floors").insert(floors);
      const rooms = [
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[0].id, name: "101", sharing_type: "Double", monthly_rent: 7500 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[0].id, name: "102", sharing_type: "Triple", monthly_rent: 6500 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[1].id, name: "201", sharing_type: "Double", monthly_rent: 8000 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[1].id, name: "202", sharing_type: "Single", monthly_rent: 11000 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[2].id, name: "301", sharing_type: "Double", monthly_rent: 8500 },
        { id: crypto.randomUUID(), property_id: propertyIdNew, floor_id: floors[2].id, name: "302", sharing_type: "Triple", monthly_rent: 7000 },
      ];
      await supabase.from("rooms").insert(rooms);
      const bedDefs = [
        { room: 0, label: "A", status: "occupied" }, { room: 0, label: "B", status: "occupied" },
        { room: 1, label: "A", status: "occupied" }, { room: 1, label: "B", status: "occupied" }, { room: 1, label: "C", status: "vacant" },
        { room: 2, label: "A", status: "occupied" }, { room: 2, label: "B", status: "notice" },
        { room: 3, label: "A", status: "occupied" },
        { room: 4, label: "A", status: "occupied" }, { room: 4, label: "B", status: "vacant" },
        { room: 5, label: "A", status: "occupied" }, { room: 5, label: "B", status: "occupied" }, { room: 5, label: "C", status: "occupied" },
      ];
      const beds = bedDefs.map(b => ({ id: crypto.randomUUID(), property_id: propertyIdNew, room_id: rooms[b.room].id, label: b.label, status: b.status }));
      await supabase.from("beds").insert(beds);
      const names = ["Rahul Sharma","Amit Verma","Saurabh Singh","Vikas Yadav","Neha Gupta","Priya Jain","Rohit Kumar","Ankit Mishra","Pooja Singh","Deepak Tomar"];
      const occupiedBeds = beds.filter(b=>b.status==="occupied" || b.status==="notice");
      const tenants = occupiedBeds.slice(0,10).map((b, i) => ({
        id: crypto.randomUUID(), property_id: propertyIdNew, bed_id: b.id, full_name: names[i], phone: `+91 9811${String(10000+i*37).slice(-5)}`,
        monthly_rent: rooms.find(r=>r.id===b.room_id)?.monthly_rent || 7000, security_deposit: 7000, status: b.status==="notice"?"on_notice":"active", kyc_status: i%3===0?"pending":"verified", rent_due_day: 5, move_in_date: "2026-01-01"
      }));
      await supabase.from("tenants").insert(tenants);
      const payments = tenants.map((t, i) => ({ tenant_id: t.id, property_id: propertyIdNew, month: "2026-12-01", amount_due: t.monthly_rent, amount_paid: i%4===0 ? 0 : t.monthly_rent, status: i%4===0 ? "pending" : "paid", mode: i%4===0 ? null : "upi" }));
      await supabase.from("payments").insert(payments);
      window.location.reload();
    } catch (e: any) {
      alert(e.message || "Failed to load sample data");
    } finally { setSaving(false); }
  }
  const upcomingMoveouts = data.tenants.filter(t => {
    if (t.status !== "on_notice" || !t.notice_date) return false;
    const d = new Date(t.notice_date); const now = new Date("2026-12-11"); const in30 = new Date("2026-12-11"); in30.setDate(in30.getDate() + 30);
    return d >= now && d <= in30;
  });
  const openTickets = data.tickets.filter(t => t.status !== "resolved");
  const property = properties.find(p => p.id === propertyId);

  async function handleCollectRent() {
    if (!selectedTenant) return;
    setSaving(true); setNotice(null);
    try {
      const amount = Number(selectedTenant.monthly_rent);
      await upsertPaymentForTenant(selectedTenant.id, propertyId, currentMonth, amount, amount, "upi");
      setNotice(`Rent collected: ${inr(amount)} from ${selectedTenant.full_name} (UPI).`);
      await refresh(propertyId);
    } catch (e: any) { setNotice(e.message || "Failed to collect rent"); }
    finally { setSaving(false); }
  }

  function handleWhatsAppReminder() {
    if (!selectedTenant) return;
    const amount = selectedPayment ? Math.max(Number(selectedPayment.amount_due) - Number(selectedPayment.amount_paid), 0) : Number(selectedTenant.monthly_rent);
    const msg = encodeURIComponent(`Hi ${selectedTenant.full_name}, this is a friendly reminder from PGPilot for ${property?.name}. Your rent of ${inr(amount)} for December 2026 is pending. Please pay via UPI/cash at your convenience. Thank you.`);
    const phone = (selectedTenant.phone || "").replace(/[^\d]/g, "");
    window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground">December 2026</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Overview</h1>
          <p className="text-sm text-muted-foreground mt-1">{property ? `${property.address || ""}${property.city ? ", " + property.city : ""}` : "Add your first PG property to get started."}</p>
        </div>
      </div>
      {!propertyId && !loading && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <h2 className="text-lg font-semibold">Add your first PG property</h2>
          <p className="text-sm text-muted-foreground mt-2">Create a property, then add floors, rooms, beds, and tenants to see occupancy and rent tracking here.</p>
          <button onClick={loadSampleData} disabled={saving} className="mt-5 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Loading sample data..." : "Load sample PG data"}</button>
        </div>
      )}

      {tenantNotices.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {tenantNotices.length} move-out notice{tenantNotices.length>1?'s':''} pending review from tenants.
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard icon={<BedIcon />} label="Beds occupied" value={`${occupiedBeds}/${totalBeds}`} sub={`${occupancyPct}% occupancy`} tone="neutral" />
        <KpiCard icon={<IndianRupee className="h-4 w-4" />} label="Rent collected (Dec)" value={inr(collected)} sub={`${inr(pending)} pending`} tone={pending > 0 ? "warn" : "good"} />
        <KpiCard icon={<DoorOpen className="h-4 w-4" />} label="Move-outs in 30 days" value={String(upcomingMoveouts.length)} sub={upcomingMoveouts[0] ? `Next: ${upcomingMoveouts[0].full_name}` : "No upcoming move-outs"} tone={upcomingMoveouts.length ? "warn" : "neutral"} />
        <KpiCard icon={<Wrench className="h-4 w-4" />} label="Open tickets" value={String(openTickets.length)} sub={openTickets[0] ? openTickets[0].title : "All clear"} tone={openTickets.length ? "danger" : "good"} />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0 gap-4 flex-wrap">
          <div>
            <CardTitle className="text-base font-semibold">Bed matrix</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">Select a bed to view details and collect rent.</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Legend dot="bg-emerald-500" label="Occupied" />
            <Legend dot="bg-amber-400" label="Notice period" />
            <Legend dot="bg-rose-400" label="Vacant" />
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {loading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">Loading property...</div>
          ) : (
            <div className="space-y-6">
              {data.floors.map(floor => {
                const rooms = data.rooms.filter(r => r.floor_id === floor.id);
                return (
                  <div key={floor.id}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="text-sm font-medium">{floor.name}</div>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {rooms.map(room => {
                        const beds = data.beds.filter(b => b.room_id === room.id);
                        return (
                          <div key={room.id} className="rounded-2xl border border-border bg-background/60 p-4">
                            <div className="flex items-center justify-between mb-3 gap-2">
                              <div>
                                <div className="text-sm font-medium">{room.name}</div>
                                <div className="text-xs text-muted-foreground mt-0.5 capitalize">{room.room_type} sharing · {inr(Number(room.monthly_rent))}/bed</div>
                              </div>
                              <Badge variant="secondary" className="capitalize">{room.room_type}</Badge>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              {beds.map(bed => {
                                const tenant = tenantByBed.get(bed.id);
                                const status = bed.status;
                                const style = status === "occupied" ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100/70" : status === "notice" ? "border-amber-200 bg-amber-50 hover:bg-amber-100/70" : "border-rose-200 bg-rose-50/60 hover:bg-rose-100/60";
                                const dot = status === "occupied" ? "bg-emerald-500" : status === "notice" ? "bg-amber-400" : "bg-rose-400";
                                return (
                                  <button key={bed.id} onClick={() => { setSelectedBedId(bed.id); setNotice(null); }}
                                    className={cn("rounded-xl border p-3 text-left transition-colors min-h-[92px]", style, selectedBedId === bed.id && "ring-2 ring-primary ring-offset-1")}>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-medium text-foreground">{bed.label}</span>
                                      <span className={cn("h-2 w-2 rounded-full", dot)} />
                                    </div>
                                    {tenant ? (
                                      <div className="mt-3">
                                        <div className="h-7 w-7 rounded-full bg-white border border-border grid place-items-center text-[10px] font-semibold text-foreground">{initials(tenant.full_name)}</div>
                                        <div className="mt-2 text-[11px] font-medium text-foreground truncate">{tenant.full_name.split(" ")[0]}</div>
                                        <div className="text-[10px] text-muted-foreground capitalize">{status === "notice" ? "On notice" : "Occupied"}</div>
                                      </div>
                                    ) : (
                                      <div className="mt-6 text-[11px] text-muted-foreground">Vacant</div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {data.floors.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">No floors yet. Add rooms from Properties & rooms.</div>}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedBed && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/20" onClick={() => setSelectedBedId(null)} />
          <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl flex flex-col">
            <div className="h-16 px-5 border-b border-border flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{selectedRoom?.name} · {selectedBed.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{selectedFloor?.name} · {property?.name}</div>
              </div>
              <button onClick={() => setSelectedBedId(null)} className="h-8 w-8 rounded-lg border border-border grid place-items-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="flex items-center gap-2">
                <StatusPill status={selectedBed.status} />
                <span className="text-xs text-muted-foreground">{inr(Number(selectedBed.monthly_rent ?? selectedRoom?.monthly_rent ?? 0))}/month</span>
              </div>

              {selectedTenant ? (
                <>
                  <div className="rounded-2xl border border-border p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 text-primary grid place-items-center text-sm font-semibold">{initials(selectedTenant.full_name)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{selectedTenant.full_name}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1"><Phone className="h-3 w-3" />{selectedTenant.phone || "—"}</div>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <Field label="KYC (Aadhaar)" value={<span className="inline-flex items-center gap-1">{selectedTenant.kyc_status === "verified" ? <><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Verified</> : selectedTenant.kyc_status === "pending" ? "Pending" : "Rejected"} <span className="text-muted-foreground">· {selectedTenant.id_proof_number || "—"}</span></span>} />
                      <Field label="Move-in" value={shortDate(selectedTenant.move_in_date)} />
                      <Field label="Rent due day" value={`${selectedTenant.rent_due_day}th of month`} />
                      <Field label="Security deposit" value={inr(Number(selectedTenant.security_deposit))} />
                      {selectedTenant.notice_date && <Field label="Notice date" value={shortDate(selectedTenant.notice_date)} />}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium">Rent status</div>
                      <PaymentBadge status={selectedPayment?.status || "pending"} />
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <Field label="December due" value={inr(Number(selectedPayment?.amount_due ?? selectedTenant.monthly_rent))} />
                      <Field label="Paid" value={inr(Number(selectedPayment?.amount_paid ?? 0))} />
                      <Field label="Mode" value={selectedPayment?.mode ? selectedPayment.mode.toUpperCase() : "—"} />
                      <Field label="Paid on" value={shortDate(selectedPayment?.paid_at)} />
                    </div>
                    {notice && <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">{notice}</div>}
                    <div className="mt-4 flex gap-2">
                      <button onClick={handleCollectRent} disabled={saving || selectedPayment?.status === "paid"} className="flex-1 h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 hover:opacity-95 inline-flex items-center justify-center gap-2">
                        <CheckCircle2 className="h-4 w-4" /> {selectedPayment?.status === "paid" ? "Rent paid" : saving ? "Saving..." : "Collect rent (UPI)"}
                      </button>
                      <button onClick={handleWhatsAppReminder} className="h-9 px-3 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary inline-flex items-center gap-2">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center">
                  <div className="mx-auto h-10 w-10 rounded-full bg-secondary grid place-items-center text-muted-foreground"><User className="h-5 w-5" /></div>
                  <div className="mt-3 text-sm font-medium">No tenant assigned</div>
                  <p className="mt-1 text-xs text-muted-foreground">This bed is vacant. Add a tenant from the Tenants page to assign it.</p>
                  <a href="/tenants" className="inline-flex mt-4 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium items-center">Go to tenants</a>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function KpiCard({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone: "neutral"|"good"|"warn"|"danger" }) {
  const toneClass = tone === "good" ? "text-emerald-700" : tone === "warn" ? "text-amber-700" : tone === "danger" ? "text-rose-700" : "text-muted-foreground";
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
function Legend({ dot, label }: { dot: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", dot)} />{label}</span>;
}
function StatusPill({ status }: { status: Bed["status"] }) {
  if (status === "occupied") return <Badge variant="low">Occupied</Badge>;
  if (status === "notice") return <Badge variant="medium">On notice</Badge>;
  return <Badge variant="high">Vacant</Badge>;
}
function PaymentBadge({ status }: { status: Payment["status"] | "pending" }) {
  if (status === "paid") return <Badge variant="low">Paid</Badge>;
  if (status === "partial") return <Badge variant="medium">Partial</Badge>;
  if (status === "overdue") return <Badge variant="high">Overdue</Badge>;
  return <Badge variant="secondary">Pending</Badge>;
}
function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return <div><div className="text-muted-foreground">{label}</div><div className="mt-1 text-foreground font-medium">{value}</div></div>;
}
function BedIcon() {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 7v10M21 17V9a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v8M3 15h18M7 11h6"/></svg>;
}
