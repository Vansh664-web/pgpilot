"use client";

import { useState } from "react";
import { ChevronDown, LifeBuoy, MessageCircle, Phone, Send } from "lucide-react";
import { cn } from "@/lib/utils";

const faqs = [
  { q: "My payment is not showing as paid", a: "UPI payments usually verify within 10 minutes. If it has been longer, open a ticket with the UTR number and the amount." },
  { q: "How do I get my deposit back?", a: "Give 30 days notice from the Notice tab. The owner settles the deposit after deducting unpaid rent, electricity and damages." },
  { q: "Can I change my meal preference?", a: "Yes — update it on the Home tab before 9 PM for the next day. The kitchen locks preferences after that." },
  { q: "I lost my room key", a: "Raise a complaint under Complaints > Lost key. A replacement is issued at the front desk against a ₹200 charge." },
];

export default function PortalSupportPage() {
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Payment issue");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  function submit() {
    if (!subject.trim() || !message.trim()) return;
    setSent(`Ticket raised (#${Math.floor(1000 + Math.random() * 9000)}). The owner and warden are notified; expect a reply within a day.`);
    setSubject("");
    setMessage("");
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Support</h1>
        <p className="mt-1 text-sm text-muted-foreground">Reach the owner or warden, or find a quick answer below.</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <a href="tel:+919811044556" className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-3.5 text-sm font-medium"><span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary"><Phone className="h-4 w-4" /></span> Call warden</a>
        <a href="https://wa.me/919811044556" className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-3.5 text-sm font-medium"><span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700"><MessageCircle className="h-4 w-4" /></span> WhatsApp</a>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold"><LifeBuoy className="h-4 w-4 text-primary" /> Raise a ticket</div>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
          <option>Payment issue</option><option>Maintenance</option><option>Food / mess</option><option>Security</option><option>Other</option>
        </select>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="Describe the issue" className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm" />
        <button onClick={submit} disabled={!subject.trim() || !message.trim()} className="h-10 w-full rounded-xl bg-primary text-sm font-medium text-primary-foreground inline-flex items-center justify-center gap-2 disabled:opacity-50"><Send className="h-4 w-4" /> Submit ticket</button>
        {sent && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{sent}</p>}
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium text-muted-foreground">Quick answers</div>
        {faqs.map((f, i) => (
          <div key={f.q} className="rounded-2xl border border-border bg-card">
            <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex w-full items-center justify-between gap-3 p-3.5 text-left text-sm font-medium">
              {f.q}
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", openFaq === i && "rotate-180")} />
            </button>
            {openFaq === i && <p className="border-t border-border px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
