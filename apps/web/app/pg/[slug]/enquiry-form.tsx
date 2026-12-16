"use client";
import { useState } from "react";
import { createEnquiry } from "@/lib/data";

export function EnquiryForm({ propertyId, demo = false }: { propertyId: string; demo?: boolean }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (demo) { setDone(true); return; }
    setSaving(true); setError(null);
    try {
      await createEnquiry({ property_id: propertyId, name: name.trim(), phone: phone.trim(), message: message.trim() || null, preferred_visit_date: date || null });
      setDone(true); setName(""); setPhone(""); setMessage(""); setDate("");
    } catch (err: any) {
      setError(err?.message || "Could not send enquiry. Please try again.");
    } finally { setSaving(false); }
  }
  if (done)
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        {demo ? "This is a demo listing, so no enquiry was sent. Open a live listing to contact an owner." : "Enquiry sent. The owner will contact you soon."}
      </div>
    );
  return (
    <form onSubmit={submit} className="space-y-3">
      <input value={name} onChange={e=>setName(e.target.value)} required placeholder="Your name" className="h-11 w-full rounded-xl border border-border px-3 text-sm" />
      <input value={phone} onChange={e=>setPhone(e.target.value)} required placeholder="Phone number" className="h-11 w-full rounded-xl border border-border px-3 text-sm" />
      <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="h-11 w-full rounded-xl border border-border px-3 text-sm" />
      <textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Message (optional)" className="w-full rounded-xl border border-border px-3 py-2 text-sm min-h-[90px]" />
      {error && <p className="text-xs text-rose-600" role="alert">{error}</p>}
      <button disabled={saving} className="h-11 w-full rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">{saving ? "Sending..." : "Book a visit / Enquire now"}</button>
    </form>
  );
}
