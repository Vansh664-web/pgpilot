"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, RotateCcw, Send, Sparkles } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Surface = "owner" | "tenant" | "marketplace";

type ToolChip = { name: string; label: string; ok: boolean };
type Source = { title: string; method?: string };

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  tools?: ToolChip[];
  sources?: Source[];
  mode?: "live" | "demo";
  error?: boolean;
};

export type ChatResult = {
  tools: ToolChip[];
  sources: Source[];
  mode: "live" | "demo";
  at: string;
};

type Props = {
  surface: Surface;
  suggestions: { label: string; prompt: string }[];
  placeholder?: string;
  emptyTitle: string;
  emptyBody: string;
  propertyId?: string | null;
  organizationId?: string | null;
  onResult?: (result: ChatResult) => void;
  className?: string;
};

export function AssistantChat({
  surface,
  suggestions,
  placeholder = "Ask about rent or occupancy…",
  emptyTitle,
  emptyBody,
  propertyId,
  organizationId,
  onResult,
  className,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;

    setInput("");
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", text: message }]);
    setLoading(true);

    try {
      const { data } = await supabaseBrowser.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, surface, conversationId, propertyId, organizationId }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        conversationId?: string;
        tools?: ToolChip[];
        sources?: Source[];
        mode?: "live" | "demo";
      };

      if (!res.ok || !payload.reply) {
        setMessages((m) => [
          ...m,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: payload.error || "The assistant could not answer. Try again in a moment.",
            error: true,
          },
        ]);
        return;
      }

      if (payload.conversationId) setConversationId(payload.conversationId);
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: payload.reply!,
          tools: payload.tools,
          sources: payload.sources,
          mode: payload.mode,
        },
      ]);
      onResult?.({
        tools: payload.tools || [],
        sources: payload.sources || [],
        mode: payload.mode || "demo",
        at: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      });
    } catch {
      setMessages((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", text: "Network error. Check your connection and retry.", error: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setMessages([]);
    setConversationId(null);
    setInput("");
  }

  return (
    <section className={cn("flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-md)]", className)}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight">PGPilot assistant</h2>
            <p className="text-xs text-muted-foreground">Read-only, grounded in your data</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button onClick={reset} className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground sm:h-8 sm:px-2">
            <RotateCcw className="h-3.5 w-3.5" /> New chat
          </button>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5" style={{ maxHeight: 520, minHeight: 320 }}>
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-start justify-center gap-4 py-6">
            <div>
              <h3 className="text-base font-semibold tracking-tight">{emptyTitle}</h3>
              <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">{emptyBody}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.label}
                  onClick={() => send(s.prompt)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground sm:min-h-8"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                m.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : m.error
                    ? "border border-destructive/30 bg-destructive/5 text-foreground"
                    : "bg-secondary/70 text-foreground"
              )}
            >
              {m.role === "assistant" ? <RichText text={m.text} /> : <p className="whitespace-pre-wrap">{m.text}</p>}

              {!!m.tools?.length && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.tools.map((t) => (
                    <span
                      key={t.name}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium",
                        t.ok ? "bg-background text-emerald-700" : "bg-background text-rose-700"
                      )}
                    >
                      {t.ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                      {t.label}
                    </span>
                  ))}
                </div>
              )}

              {!!m.sources?.length && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.sources.map((s) => (
                    <span key={s.title} className="inline-flex items-center gap-1 rounded-md bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                      <FileText className="h-3 w-3" /> {s.title}
                    </span>
                  ))}
                </div>
              )}

              {m.mode === "demo" && m.role === "assistant" && (
                <p className="mt-2 text-xs text-muted-foreground">Sample data — connect the database for live answers.</p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-secondary/70 px-4 py-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:240ms]" />
                Checking your data…
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-2 focus-within:border-primary/50">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            aria-label="Message the assistant"
            placeholder={placeholder}
            className="max-h-28 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted-foreground sm:min-h-9 sm:py-2"
          />
          <button
            onClick={() => void send(input)}
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[7px] bg-primary text-primary-foreground transition-opacity disabled:opacity-40 sm:h-9 sm:w-9"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-xs text-muted-foreground">
          Answers use only your organization&apos;s data. Nothing is sent to other owners.
        </p>
      </div>
    </section>
  );
}

function RichText({ text }: { text: string }) {
  const lines = text.split("\n").filter((line) => line.trim());
  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        const bullet = /^[•\-]\s+/.test(line.trim());
        return (
          <p key={index} className={cn(bullet && "pl-2")}>
            {bullet && <span className="mr-1.5 text-muted-foreground">•</span>}
            <Inline text={line.replace(/^[•\-]\s+/, "")} />
          </p>
        );
      })}
    </div>
  );
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}
