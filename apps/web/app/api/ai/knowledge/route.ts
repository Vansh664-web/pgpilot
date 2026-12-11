import { NextResponse } from "next/server";
import { resolveScope, serviceDb } from "@/lib/ai/scope";
import { DEMO_KNOWLEDGE, extractText, indexKnowledge, MAX_UPLOAD_BYTES, SUPPORTED_TYPES } from "@/lib/ai/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const scope = await resolveScope(req, { surface: "owner" });
  if (scope.mode === "demo" || !scope.organizationId) {
    return NextResponse.json({
      mode: "demo",
      documents: DEMO_KNOWLEDGE.map((doc, index) => ({
        id: `demo-${index}`,
        title: doc.title,
        status: "ready" as const,
        chunks: 1,
        size: doc.text.length,
        createdAt: "2026-12-01",
      })),
    });
  }

  const db = serviceDb();
  if (!db) return NextResponse.json({ error: "Database not configured" }, { status: 503 });

  const { data, error } = await db
    .from("knowledge_documents")
    .select("id, title, status, chunk_count, size_bytes, created_at, error")
    .eq("organization_id", scope.organizationId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    mode: "live",
    documents: (data || []).map((d: { id: string; title: string; status: string; chunk_count: number; size_bytes: number; created_at: string }) => ({
      id: d.id,
      title: d.title,
      status: d.status,
      chunks: d.chunk_count,
      size: d.size_bytes,
      createdAt: d.created_at.slice(0, 10),
    })),
  });
}

export async function POST(req: Request) {
  const scope = await resolveScope(req, { surface: "owner" });

  // Authentication first: an anonymous caller learns nothing about how the
  // server is configured, only that this needs a session.
  if (scope.mode !== "live" || !scope.userId) {
    return NextResponse.json({ error: "Sign in to upload knowledge documents." }, { status: 401 });
  }
  if (!["owner", "manager"].includes(scope.role)) {
    return NextResponse.json({ error: "Only owners and managers can upload knowledge." }, { status: 403 });
  }

  const db = serviceDb();
  if (!db || !scope.organizationId) {
    return NextResponse.json(
      { error: "Connect Supabase with SUPABASE_SERVICE_ROLE_KEY to index documents." },
      { status: 503 }
    );
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "File is required" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 413 });
  }
  if (file.type && !SUPPORTED_TYPES.includes(file.type) && !/\.(txt|md|markdown|csv|json|pdf)$/i.test(file.name)) {
    return NextResponse.json({ error: "Upload a PDF, TXT, Markdown, CSV or JSON file" }, { status: 415 });
  }

  try {
    const text = await extractText(file);
    if (text.replace(/\s/g, "").length < 40) {
      return NextResponse.json({ error: "No readable text found in this file" }, { status: 422 });
    }
    const propertyId = (form?.get("propertyId") as string) || scope.propertyId || null;
    const title = ((form?.get("title") as string) || file.name.replace(/\.[^.]+$/, "")).trim().slice(0, 120);

    const result = await indexKnowledge(db, {
      organizationId: scope.organizationId,
      propertyId,
      userId: scope.userId,
      title,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      text,
    });
    return NextResponse.json({ ok: true, ...result, title });
  } catch (error) {
    const code = error instanceof Error ? error.message : "INDEX_FAILED";
    return NextResponse.json({ error: code }, { status: 422 });
  }
}

export async function DELETE(req: Request) {
  const scope = await resolveScope(req, { surface: "owner" });
  const db = serviceDb();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  if (scope.mode === "demo" || !scope.organizationId || !db) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const { error } = await db
    .from("knowledge_documents")
    .delete()
    .eq("id", id)
    .eq("organization_id", scope.organizationId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
