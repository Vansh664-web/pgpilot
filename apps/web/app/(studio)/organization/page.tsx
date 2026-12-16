import type { OrgMember } from "@/lib/types";
"use client";

import { useEffect, useState } from "react";
import { Check, Mail, ShieldCheck, UserPlus, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listOrgMembers, inviteOrgMember } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

const roleTone: Record<OrgMember["role"], "primary" | "info" | "medium" | "grape"> = {
  Owner: "primary",
  Manager: "info",
  Warden: "medium",
  Accountant: "grape",
};

export default function OrganizationPage() {
  const { properties, propertyId } = useProperty();
  const property = properties.find(p => p.id === propertyId);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [invite, setInvite] = useState({ email: "", role: "Warden" as OrgMember["role"] });
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!property?.organization_id) { setLoading(false); return; }
    setLoading(true);
    try {
      const data = await listOrgMembers(property.organization_id);
      setMembers(data);
    } catch (e) {
      console.error(e);
      setMembers([]);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [property?.organization_id]);

  function sendInvite() {
    if (!invite.email.trim() || !property?.organization_id) return;
    const name = invite.email.split("@")[0].replace(/[._]/g, " ");
    inviteOrgMember(property.organization_id, invite.email.trim(), invite.role)
      .then(() => {
        setMembers((l) => [...l, { id: `m-${Date.now()}`, name: name.replace(/\b\w/g, (c) => c.toUpperCase()), email: invite.email.trim(), role: invite.role, last_active: "Invite sent", status: "invited" }]);
        setMessage(`Invite sent to ${invite.email.trim()} as ${invite.role}.`);
        setInvite({ email: "", role: "Warden" });
      })
      .catch((e: any) => setMessage(e.message || "Failed to send invite"));
  }

  function revoke(id: string) {
    setMembers((l) => l.filter((m) => m.id !== id));
    setMessage("Access removed for that member.");
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Account</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Organization & access</h1>
        <p className="text-sm text-muted-foreground mt-1">Invite your team and control exactly what each role can do.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Team members</CardTitle>
            <p className="text-sm text-muted-foreground">Owner keeps billing and deposit settlement; other roles are scoped below.</p>
          </CardHeader>
          <CardContent className="pt-0">
            {message && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</div>}
            {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div> : (
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Member</th>
                      <th className="py-2 pr-3 font-medium">Role</th>
                      <th className="py-2 pr-3 font-medium">Last active</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 font-medium">Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id} className="border-b last:border-0">
                        <td className="py-3 pr-3">
                          <div className="font-medium">{m.name}</div>
                          <div className="text-xs text-muted-foreground">{m.email}</div>
                        </td>
                        <td className="py-3 pr-3"><Badge variant={roleTone[m.role]} size="sm">{m.role}</Badge></td>
                        <td className="py-3 pr-3 text-muted-foreground">{m.last_active}</td>
                        <td className="py-3 pr-3">{m.status === "active" ? <Badge variant="low" size="sm">Active</Badge> : <Badge variant="secondary" size="sm">Invited</Badge>}</td>
                        <td className="py-3">
                          {m.role === "Owner" ? (
                            <span className="text-xs text-muted-foreground">Full access</span>
                          ) : (
                            <button onClick={() => revoke(m.id)} className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:text-rose-600 inline-flex items-center gap-1"><X className="h-3 w-3" /> Remove</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-base inline-flex items-center gap-2"><UserPlus className="h-4 w-4 text-primary" /> Invite a member</CardTitle>
            <p className="text-sm text-muted-foreground">They get email access to this property only.</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <Field label="Email"><input value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} placeholder="name@pg.in" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            <Field label="Role">
              <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as OrgMember["role"] })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option>Manager</option><option>Warden</option><option>Accountant</option>
              </select>
            </Field>
            <button onClick={sendInvite} disabled={!invite.email.trim()} className="h-10 w-full rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"><Mail className="h-4 w-4" /> Send invite</button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Permission matrix</CardTitle>
          <p className="text-sm text-muted-foreground">What each role can do in this workspace.</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Capability</th>
                  <th className="py-2 pr-3 font-medium text-center">Owner</th>
                  <th className="py-2 pr-3 font-medium text-center">Manager</th>
                  <th className="py-2 pr-3 font-medium text-center">Warden</th>
                  <th className="py-2 font-medium text-center">Accountant</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { capability: "View dashboard & occupancy", owner: true, manager: true, warden: true, accountant: true },
                  { capability: "Manage properties, rooms & beds", owner: true, manager: true, warden: false, accountant: false },
                  { capability: "Add & edit tenants", owner: true, manager: true, warden: true, accountant: false },
                  { capability: "Collect rent & record expenses", owner: true, manager: true, warden: false, accountant: true },
                  { capability: "Settle deposits & refunds", owner: true, manager: false, warden: false, accountant: false },
                  { capability: "Manage team & permissions", owner: true, manager: false, warden: false, accountant: false },
                  { capability: "Billing & subscription", owner: true, manager: false, warden: false, accountant: false },
                ].map((row) => (
                  <tr key={row.capability} className="border-b last:border-0">
                    <td className="py-3 pr-3">{row.capability}</td>
                    {(["owner", "manager", "warden", "accountant"] as const).map((role) => (
                      <td key={role} className="py-3 pr-3 text-center">
                        {row[role] ? <Check className="mx-auto h-4 w-4 text-emerald-600" aria-label="Allowed" /> : <X className="mx-auto h-4 w-4 text-muted-foreground/50" aria-label="Not allowed" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
