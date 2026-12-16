import type { Announcement } from "@/lib/types";
"use client";

import { useEffect, useMemo, useState } from "react";
import { Megaphone, Pin, Plus, Send, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listAnnouncements, createAnnouncement, updateAnnouncement } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Tab = "all" | "published" | "draft";

export default function AnnouncementsPage() {
  const { propertyId, role, properties } = useProperty();
  const property = properties.find((p) => p.id === propertyId);
  const [list, setList] = useState<Announcement[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [form, setForm] = useState({ title: "", body: "", audience: "All tenants" as Announcement["audience"], pinned: false });
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!propertyId) return;
    const data = await listAnnouncements(propertyId);
    setList(data);
  }
  useEffect(() => { load(); }, [propertyId]);

  const visible = useMemo(() => {
    const filtered = tab === "all" ? list : list.filter((a) => a.status === tab);
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [list, tab]);

  async function publish() {
    if (!form.title.trim() || !form.body.trim() || !propertyId) return;
    setSaving(true);
    try {
      await createAnnouncement({ property_id: propertyId, organization_id: property?.organization_id || null, title: form.title.trim(), body: form.body.trim(), audience: form.audience, pinned: form.pinned, created_by: null, status: "published" });
      setMessage("Announcement published.");
      setForm({ title: "", body: "", audience: "All tenants", pinned: false });
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to publish"); }
    finally { setSaving(false); }
  }

  async function saveDraft() {
    if (!form.title.trim() || !form.body.trim() || !propertyId) return;
    setSaving(true);
    try {
      await createAnnouncement({ property_id: propertyId, organization_id: property?.organization_id || null, title: form.title.trim(), body: form.body.trim(), audience: form.audience, pinned: form.pinned, created_by: null, status: "draft" });
      setMessage("Draft saved.");
      setForm({ title: "", body: "", audience: "All tenants", pinned: false });
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to save draft"); }
    finally { setSaving(false); }
  }

  async function togglePin(id: string) {
    const ann = list.find(a => a.id === id);
    if (!ann) return;
    await updateAnnouncement(id, { pinned: !ann.pinned });
    await load();
  }

  async function remove(id: string) {
    await updateAnnouncement(id, { status: "draft" });
    setMessage("Announcement archived.");
    await load();
  }

  const counts = { all: list.length, published: list.filter((a) => a.status === "published").length, draft: list.filter((a) => a.status === "draft").length };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Tenant communication</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Announcements</h1>
        <p className="text-sm text-muted-foreground mt-1">Share updates with tenants and staff; pinned announcements stay on top of the tenant portal.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
            {(["all", "published", "draft"] as Tab[]).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cn("h-9 rounded-lg px-4 text-sm font-medium capitalize", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>
                {t} <span className="ml-1 text-xs opacity-70">{counts[t]}</span>
              </button>
            ))}
          </div>

          {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

          {visible.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {a.pinned && <Badge variant="medium" size="sm"><Pin className="h-3 w-3" /> Pinned</Badge>}
                      <Badge variant={a.status === "published" ? "low" : "secondary"} size="sm">{a.status === "published" ? "Published" : "Draft"}</Badge>
                      <Badge variant="info" size="sm">{a.audience}</Badge>
                    </div>
                    <h2 className="mt-2 text-base font-semibold">{a.title}</h2>
                    <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{a.body}</p>
                    <div className="mt-3 text-xs text-muted-foreground">{a.created_by || "Owner"} · {new Date(a.created_at).toLocaleDateString("en-IN")}</div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {role === "owner" && (
                      <>
                        <button onClick={() => togglePin(a.id)} aria-label={a.pinned ? "Unpin announcement" : "Pin announcement"} className={cn("h-8 w-8 rounded-lg border grid place-items-center", a.pinned ? "border-amber-300 bg-amber-50 text-amber-700" : "border-border text-muted-foreground hover:text-foreground")}><Pin className="h-3.5 w-3.5" /></button>
                        <button onClick={() => remove(a.id)} aria-label="Archive announcement" className="h-8 w-8 rounded-lg border border-border grid place-items-center text-muted-foreground hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {visible.length === 0 && <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Nothing here yet. Write the first announcement.</CardContent></Card>}
        </div>

        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-base inline-flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" /> New announcement</CardTitle>
            <p className="text-sm text-muted-foreground">Published instantly to the portal.</p>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Water tank cleaning on Sunday" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
            <Field label="Message"><textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={5} placeholder="What should tenants know?" className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm resize-none" /></Field>
            <Field label="Audience"><select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement["audience"] })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option>All tenants</option><option>Floor 1</option><option>Floor 2</option><option>Staff</option></select></Field>
            <label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} className="h-4 w-4 rounded border-border" /> Pin to top of the portal</label>
            <div className="flex gap-2">
              <button onClick={saveDraft} disabled={saving || !form.title.trim() || !form.body.trim()} className="flex-1 h-10 rounded-lg border border-border bg-background text-sm font-medium hover:bg-secondary disabled:opacity-50">Save draft</button>
              <button onClick={publish} disabled={saving || !form.title.trim() || !form.body.trim()} className="flex-1 h-10 rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"><Send className="h-4 w-4" /> Publish</button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
