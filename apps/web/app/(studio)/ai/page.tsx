"use client";

import { useState } from "react";
import { BookOpen, CheckCircle2, Sparkles, Wrench } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AssistantChat, type ChatResult } from "@/components/ai/assistant-chat";
import { KnowledgePanel } from "@/components/ai/knowledge-panel";
import { useProperty } from "../property-context";

const suggestions = [
  { label: "Revenue this month", prompt: "How much rent did we collect this month and what is pending?" },
  { label: "Occupancy", prompt: "What is our occupancy right now and which beds are free?" },
  { label: "Expenses", prompt: "Where did we spend the most this month?" },
  { label: "Upcoming check-outs", prompt: "Who is checking out in the next 60 days?" },
  { label: "Booking insights", prompt: "How are booking requests converting this month?" },
];

export default function AiWorkspacePage() {
  const { properties, propertyId, role } = useProperty();
  const property = properties.find((p) => p.id === propertyId);
  const [runs, setRuns] = useState<ChatResult[]>([]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">AI assistant</h1>
            <Badge variant="grape" size="sm">Org-scoped</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{property?.name || "All properties"}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5">
            <Wrench className="h-3.5 w-3.5" /> Read-only tools
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 capitalize">
            {role}
          </span>
        </div>
      </div>

      <Tabs defaultValue="assistant">
        <TabsList>
          <TabsTrigger value="assistant">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Assistant
          </TabsTrigger>
          <TabsTrigger value="knowledge">
            <BookOpen className="mr-1.5 h-3.5 w-3.5" /> Knowledge base
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assistant" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <AssistantChat
              surface="owner"
              propertyId={propertyId}
              suggestions={suggestions}
              emptyTitle="Ask about your PG business"
              emptyBody="Revenue, pending rent, occupancy, expenses, check-outs and bookings — answered from live records, with the tools it used shown under each answer."
              placeholder="Ask about revenue or occupancy…"
              onResult={(result) => setRuns((r) => [result, ...r].slice(0, 8))}
            />

            <aside className="space-y-4">
              <div className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-md)]">
                <h2 className="text-sm font-semibold tracking-tight">Scope</h2>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Property</dt>
                    <dd className="truncate font-medium">{property?.name || "All properties"}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Knowledge</dt>
                    <dd className="font-medium">This organization</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Write access</dt>
                    <dd className="font-medium">None</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-md)]">
                <h2 className="text-sm font-semibold tracking-tight">Tool runs</h2>
                {runs.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No runs yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {runs.map((run, index) => (
                      <li key={`${run.at}-${index}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span>{run.at}</span>
                          <span className="capitalize">{run.mode}</span>
                        </div>
                        {run.tools.length === 0 && <div className="text-xs text-muted-foreground">No tool needed</div>}
                        {run.tools.map((tool) => (
                          <div key={tool.name} className="flex items-center gap-1.5 text-xs">
                            <CheckCircle2 className={tool.ok ? "h-3.5 w-3.5 text-emerald-600" : "h-3.5 w-3.5 text-rose-600"} />
                            <span className="truncate">{tool.label}</span>
                          </div>
                        ))}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </TabsContent>

        <TabsContent value="knowledge" className="mt-4">
          <KnowledgePanel propertyId={propertyId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
