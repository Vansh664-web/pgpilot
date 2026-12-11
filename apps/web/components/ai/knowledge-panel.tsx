"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, Upload } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Doc = {
  id: string;
  title: string;
  status: string;
  chunks: number;
  size: number;
  createdAt: string;
};

export function KnowledgePanel({ propertyId }: { propertyId?: string | null }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [mode, setMode] = useState<"live" | "demo">("demo");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function authHeader(): Promise<Record<string, string>> {
    const { data } = await supabaseBrowser.auth.getSession();
    const token = data.session?.access_token;
    return token ? { authorization: `Bearer ${token}` } : {};
  }

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/knowledge", { headers: await authHeader() });
      const payload = (await res.json()) as { documents?: Doc[]; mode?: "live" | "demo"; error?: string };
      setDocs(payload.documents || []);
      setMode(payload.mode || "demo");
    } catch {
      setMessage("Could not load documents.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upload(file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.append("file", file);
      if (propertyId) form.append("propertyId", propertyId);
      const res = await fetch("/api/ai/knowledge", {
        method: "POST",
        headers: await authHeader(),
        body: form,
      });
      const payload = (await res.json()) as { error?: string; chunks?: number; embedded?: number };
      if (!res.ok) {
        setMessage(payload.error || "Upload failed.");
        return;
      }
      setMessage(
        `Indexed ${payload.chunks || 0} chunks${payload.embedded ? `, ${payload.embedded} embedded` : " (keyword search)"}.`
      );
      await load();
    } catch {
      setMessage("Upload failed. Check the file and retry.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove(id: string) {
    if (mode === "demo") {
      setMessage("Sample documents cannot be deleted. Upload your own once the database is connected.");
      return;
    }
    const res = await fetch(`/api/ai/knowledge?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: await authHeader(),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setMessage(payload.error || "Delete failed.");
      return;
    }
    setDocs((d) => d.filter((doc) => doc.id !== id));
    setMessage("Document removed from this organization.");
  }

  return (
    <div className="rounded-3xl border border-border bg-card shadow-[var(--shadow-md)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Knowledge base</h2>
          <p className="text-[11px] text-muted-foreground">PDF, TXT, MD, CSV or JSON, up to 10 MB</p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.txt,.md,.markdown,.csv,.json,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {busy ? "Indexing…" : "Upload document"}
          </button>
        </div>
      </div>

      <div className="divide-y divide-border">
        {loading && <div className="px-5 py-6 text-sm text-muted-foreground">Loading documents…</div>}
        {!loading && docs.length === 0 && (
          <div className="px-5 py-8 text-center">
            <FileText className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">No documents yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Upload the house rules, rent policy or agreement template. Answers cite the document title.
            </p>
          </div>
        )}
        {docs.map((doc) => (
          <div key={doc.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{doc.title}</div>
                <div className="text-[11px] text-muted-foreground">
                  {doc.chunks} chunk{doc.chunks === 1 ? "" : "s"}, {Math.max(1, Math.round(doc.size / 1024))} KB, {doc.createdAt}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  "rounded-md px-2 py-1 text-[10px] font-medium",
                  doc.status === "ready" && "bg-emerald-50 text-emerald-700",
                  doc.status === "processing" && "bg-amber-50 text-amber-700",
                  doc.status === "failed" && "bg-rose-50 text-rose-700"
                )}
              >
                {doc.status}
              </span>
              <button
                onClick={() => void remove(doc.id)}
                aria-label={`Delete ${doc.title}`}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {message && <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">{message}</p>}
      {mode === "demo" && (
        <p className="border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
          Showing sample policy documents. Add <code className="rounded bg-secondary px-1">SUPABASE_SERVICE_ROLE_KEY</code> and{" "}
          <code className="rounded bg-secondary px-1">GEMINI_API_KEY</code> to index your own files.
        </p>
      )}
    </div>
  );
}
