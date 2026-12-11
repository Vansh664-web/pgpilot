"use client";

import { useMemo, useState } from "react";
import { Megaphone, Pin } from "lucide-react";
import { announcements as seed } from "@/lib/ops-demo";
import { cn } from "@/lib/utils";

export default function PortalAnnouncementsPage() {
  const published = useMemo(() => seed.filter((a) => a.status === "published" && a.audience !== "Staff").sort((a, b) => Number(b.pinned) - Number(a.pinned)), []);
  const [openId, setOpenId] = useState<string | null>(published[0]?.id ?? null);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Announcements</h1>
        <p className="mt-1 text-sm text-muted-foreground">Updates from Sunrise PG, newest first.</p>
      </div>

      <div className="space-y-3">
        {published.map((a) => {
          const open = openId === a.id;
          return (
            <button key={a.id} onClick={() => setOpenId(open ? null : a.id)} className={cn("w-full rounded-2xl border bg-card p-4 text-left transition-shadow", open ? "border-primary/40 shadow-sm" : "border-border")}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {a.pinned ? <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700"><Pin className="h-3 w-3" /> Pinned</span> : <span className="grid h-6 w-6 place-items-center rounded-md bg-secondary text-muted-foreground"><Megaphone className="h-3 w-3" /></span>}
                  <span className="text-sm font-semibold">{a.title}</span>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">{a.createdAt}</span>
              </div>
              <p className={cn("mt-2 text-sm text-muted-foreground leading-relaxed", !open && "line-clamp-2")}>{a.body}</p>
              <div className="mt-2 text-[11px] text-muted-foreground">Posted by {a.author}</div>
            </button>
          );
        })}
        {published.length === 0 && <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">No announcements yet.</div>}
      </div>
    </div>
  );
}
