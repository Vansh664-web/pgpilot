"use client";

import { Sparkles } from "lucide-react";
import { AssistantChat } from "@/components/ai/assistant-chat";

const suggestions = [
  { label: "Gate timings", prompt: "What are the gate timings and quiet hours?" },
  { label: "Rent due", prompt: "When is my rent due and what happens if I pay late?" },
];

export default function PortalAssistantPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-primary">
        <Sparkles className="h-4 w-4" />
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Ask about your stay</h1>
      </div>

      <AssistantChat
        surface="tenant"
        suggestions={suggestions}
        emptyTitle="Hi Rahul"
        emptyBody="House rules, rent, food and complaints."
        placeholder="Ask about rules, rent or food…"
      />

      <p className="text-[11px] leading-relaxed text-muted-foreground">I explain policy only. Use Support to change a booking.</p>
    </div>
  );
}
