"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProperty } from "../property-context";
import { listEnquiries, updateEnquiry } from "@/lib/data";
import type { Enquiry } from "@/lib/types";
import { shortDate } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";

export default function LeadsPage() {
  const { propertyId, properties } = useProperty();
  const [leads, setLeads] = useState<Enquiry[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const property = properties.find(p=>p.id===propertyId);

  async function load() { if (!propertyId) return; setLeads(await listEnquiries(propertyId)); }
  useEffect(() => { load(); }, [propertyId]);

  async function convert(lead: Enquiry) {
    setSaving(lead.id);
    try {
      // create a basic tenant record (unassigned) so owner can assign bed later
      const { error } = await supabase.from('tenants').insert({
        property_id: propertyId, full_name: lead.name, phone: lead.phone,
        status: 'active', monthly_rent: 0, security_deposit: 0, rent_due_day: 5, kyc_status: 'pending'
      });
      if (error) throw error;
      await updateEnquiry(lead.id, { status: 'converted' });
      await load();
    } finally { setSaving(null); }
  }

  async function mark(lead: Enquiry, status: Enquiry['status']) {
    await updateEnquiry(lead.id, { status });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{property?.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Leads & enquiries</h1>
        <p className="text-sm text-muted-foreground mt-1">Leads from your public PG page. Convert them when they move in.</p>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Enquiries</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30"><tr className="text-left text-muted-foreground"><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Phone</th><th className="px-4 py-3 font-medium">Visit</th><th className="px-4 py-3 font-medium">Message</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Action</th></tr></thead>
              <tbody>
                {leads.map(l => (
                  <tr key={l.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{l.name}<div className="text-xs text-muted-foreground">{shortDate(l.created_at)}</div></td>
                    <td className="px-4 py-3">{l.phone}</td>
                    <td className="px-4 py-3 text-muted-foreground">{l.preferred_visit_date ? shortDate(l.preferred_visit_date) : "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-[260px] truncate">{l.message || "—"}</td>
                    <td className="px-4 py-3"><Badge variant={l.status==='new'?'high':l.status==='converted'?'low':l.status==='contacted'?'medium':'secondary'}>{l.status}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 flex-wrap">
                        {l.status !== 'converted' && <button onClick={()=>convert(l)} disabled={saving===l.id} className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50">{saving===l.id?'...':'Convert to tenant'}</button>}
                        {l.status === 'new' && <button onClick={()=>mark(l,'contacted')} className="h-8 px-3 rounded-lg border border-border text-xs">Mark contacted</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {leads.length===0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No enquiries yet. Share your public PG page to get leads.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
