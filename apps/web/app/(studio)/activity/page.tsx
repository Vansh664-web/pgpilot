"use client";

import { useMemo, useState } from "react";
import { Activity, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { activity as seed, type ActivityEvent } from "@/lib/ops-demo";
import { cn } from "@/lib/utils";

const types: { id: "all" | ActivityEvent["type"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "payment", label: "Payments" },
  { id: "tenant", label: "Tenants" },
  { id: "ops", label: "Operations" },
  { id: "admin", label: "Admin" },
  { id: "security", label: "Security" },
];

export default function ActivityPage() {
  const [type, setType] = useState<"all" | ActivityEvent["type"]>("all");
  const visible = useMemo(() => (type === "all" ? seed : seed.filter((e) => e.type === type)), [type]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Sunrise PG · Audit trail</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Activity log</h1>
        <p className="text-sm text-muted-foreground mt-1">Every payment, tenant action, ops update and security event in reverse order.</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base inline-flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Recent activity</CardTitle>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            {types.map((t) => (
              <button key={t.id} onClick={() => setType(t.id)} className={cn("h-8 rounded-lg border px-3 text-xs font-medium", type === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{t.label}</button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <ol className="relative border-l border-border ml-2">
            {visible.map((e) => (
              <li key={e.id} className="mb-5 ml-5 last:mb-0">
                <span className={cn("absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 border-background", dotClass(e.type))} />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{e.actor}</span>
                  <span className="text-sm text-muted-foreground">{e.action}</span>
                  <TypeBadge type={e.type} />
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">{e.subject} · {e.at}</div>
              </li>
            ))}
            {visible.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">No events of this type yet.</li>}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

function dotClass(type: ActivityEvent["type"]) {
  switch (type) {
    case "payment": return "bg-emerald-500";
    case "tenant": return "bg-sky-500";
    case "ops": return "bg-amber-400";
    case "security": return "bg-rose-500";
    default: return "bg-violet-500";
  }
}

function TypeBadge({ type }: { type: ActivityEvent["type"] }) {
  const map: Record<ActivityEvent["type"], { variant: "low" | "info" | "medium" | "high" | "grape"; label: string }> = {
    payment: { variant: "low", label: "Payment" },
    tenant: { variant: "info", label: "Tenant" },
    ops: { variant: "medium", label: "Ops" },
    security: { variant: "high", label: "Security" },
    admin: { variant: "grape", label: "Admin" },
  };
  const m = map[type];
  return <Badge variant={m.variant} size="sm">{m.label}</Badge>;
}
