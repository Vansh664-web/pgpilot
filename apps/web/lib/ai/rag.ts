import type { SupabaseClient } from "@supabase/supabase-js";
import { EMBED_DIMS, embedQuery, embedTexts, geminiConfigured } from "./gemini";
import type { AiScope } from "./scope";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const SUPPORTED_TYPES = ["application/pdf", "text/plain", "text/markdown", "text/csv", "application/json"];

export type KnowledgeHit = {
  documentId: string;
  title: string;
  text: string;
  score: number;
  method: "vector" | "keyword" | "demo";
};

/** Demo corpus so tenant and owner answers stay grounded before any upload. */
export const DEMO_KNOWLEDGE: { title: string; text: string }[] = [
  {
    title: "Sunrise PG house rules",
    text: "Gate closes at 11:30 PM and opens at 6:00 AM. Late entry needs a WhatsApp message to the warden. Quiet hours are 10:30 PM to 7:00 AM. Smoking and alcohol are not allowed inside the building. Guests are allowed in the common area until 9:00 PM and must be registered at the desk.",
  },
  {
    title: "Rent and deposit policy",
    text: "Rent is due on the 5th of every month. Electricity is billed separately at ₹9 per unit and split across the beds in the room. A late fee of ₹200 applies after the 10th. The security deposit is one month of rent, refunded within 7 days of check-out after deducting unpaid rent, electricity and damage. Give 30 days notice before moving out.",
  },
  {
    title: "Food and mess",
    text: "Mess serves vegetarian breakfast 7:30 to 9:30 AM, lunch 12:30 to 2:30 PM and dinner 7:30 to 9:30 PM. Sunday lunch is special. Meal preferences must be set before 9 PM for the next day. Outside food is allowed in rooms but please dispose of waste in the common bins.",
  },
  {
    title: "Complaints and maintenance",
    text: "Raise maintenance complaints in the app under Complaints. Wi-Fi, water and electricity issues are attended within 24 hours. Plumbing and electrical repairs within 48 hours. For an emergency at night, call the warden. Keep the complaint ID for follow-up.",
  },
  {
    title: "Booking and check-in",
    text: "A booking is confirmed after the owner approves the request and the first payment is verified. The bed is held for 30 minutes while the request is pending and for 2 hours after approval. Check-in needs a government photo ID and the signed agreement. The agreement is generated after payment confirmation.",
  },
];

export function chunkText(text: string, size = 900, overlap = 120): string[] {
  const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if ((current + "\n\n" + paragraph).length <= size) {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
      continue;
    }
    if (current) chunks.push(current);
    if (paragraph.length <= size) {
      current = paragraph;
      continue;
    }
    let start = 0;
    while (start < paragraph.length) {
      const end = Math.min(start + size, paragraph.length);
      chunks.push(paragraph.slice(start, end));
      if (end === paragraph.length) break;
      start = Math.max(end - overlap, start + 1);
    }
    current = "";
  }
  if (current) chunks.push(current);
  return chunks.map((c) => c.trim()).filter(Boolean);
}

export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("FILE_TOO_LARGE");
  const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
  const isText = /\.(txt|md|markdown|csv|json)$/.test(name) || file.type.startsWith("text/");

  if (isPdf) {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const buffer = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(buffer);
    const result = await pdfText(pdf, { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n\n") : result.text;
    return text;
  }
  if (isText) return file.text();
  throw new Error("UNSUPPORTED_FILE_TYPE");
}

export type IndexInput = {
  organizationId: string;
  propertyId: string | null;
  userId: string | null;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  text: string;
};

/** Chunk → embed → store, always under one organization. */
export async function indexKnowledge(
  db: SupabaseClient,
  input: IndexInput
): Promise<{ documentId: string; chunks: number; embedded: number }> {
  const { data: doc, error } = await db
    .from("knowledge_documents")
    .insert({
      organization_id: input.organizationId,
      property_id: input.propertyId,
      title: input.title,
      source: input.filename,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      uploaded_by: input.userId,
      status: "processing",
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !doc) throw new Error(error?.message || "DOCUMENT_INSERT_FAILED");

  const chunks = chunkText(input.text);
  if (!chunks.length) throw new Error("NO_TEXT_EXTRACTED");

  let embedded = 0;
  const vectors: (number[] | null)[] = chunks.map(() => null);
  if (geminiConfigured()) {
    for (let i = 0; i < chunks.length; i += 16) {
      try {
        const batch = await embedTexts(chunks.slice(i, i + 16));
        batch.forEach((vec, idx) => {
          if (vec?.length === EMBED_DIMS) {
            vectors[i + idx] = vec;
            embedded++;
          }
        });
      } catch {
        /* keyword fallback still works */
      }
    }
  }

  const rows = chunks.map((text, idx) => ({
    document_id: doc.id,
    organization_id: input.organizationId,
    chunk_index: idx,
    chunk_text: text,
    token_count: Math.ceil(text.length / 4),
    embedding: vectors[idx] ? JSON.stringify(vectors[idx]) : null,
  }));

  const { error: chunkError } = await db.from("knowledge_chunks").insert(rows);
  if (chunkError) {
    await db
      .from("knowledge_documents")
      .update({ status: "failed", error: chunkError.message, updated_at: new Date().toISOString() })
      .eq("id", doc.id);
    throw new Error(chunkError.message);
  }

  await db
    .from("knowledge_documents")
    .update({ status: "ready", chunk_count: chunks.length, error: null, updated_at: new Date().toISOString() })
    .eq("id", doc.id);

  return { documentId: doc.id, chunks: chunks.length, embedded };
}

/** Organization-scoped retrieval. Never returns another org's chunks. */
export async function retrieveKnowledge(
  db: SupabaseClient | null,
  scope: AiScope,
  query: string,
  limit = 6
): Promise<KnowledgeHit[]> {
  if (scope.mode !== "live" || !db || !scope.organizationId) {
    return rankDemoKnowledge(query, limit);
  }

  if (geminiConfigured()) {
    const vector = await embedQuery(query);
    if (vector) {
      const { data, error } = await db.rpc("match_knowledge_chunks", {
        p_organization_id: scope.organizationId,
        p_query_embedding: JSON.stringify(vector),
        p_match_count: limit,
        p_property_id: scope.propertyId,
      });
      if (!error && data?.length) {
        return (data as { chunk_id: string; document_id: string; document_title: string; chunk_text: string; similarity: number }[]).map(
          (row) => ({
            documentId: row.document_id,
            title: row.document_title,
            text: row.chunk_text,
            score: row.similarity,
            method: "vector" as const,
          })
        );
      }
    }
  }

  // Keyword fallback, still scoped to the organization.
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3)
    .slice(0, 6);
  let q = db
    .from("knowledge_chunks")
    .select("id, document_id, chunk_text")
    .eq("organization_id", scope.organizationId)
    .limit(60);
  if (terms.length) q = q.or(terms.map((t) => `chunk_text.ilike.%${t}%`).join(","));
  const { data: rows } = await q;

  const docIds = [...new Set((rows || []).map((r: { document_id: string }) => r.document_id))];
  const { data: docs } = docIds.length
    ? await db.from("knowledge_documents").select("id, title, organization_id").in("id", docIds)
    : { data: [] };
  const titles = new Map(
    (docs || [])
      .filter((d: { organization_id: string }) => d.organization_id === scope.organizationId)
      .map((d: { id: string; title: string }) => [d.id, d.title])
  );

  return (rows || [])
    .filter((r: { document_id: string }) => titles.has(r.document_id))
    .map((r: { document_id: string; chunk_text: string }) => ({
      documentId: r.document_id,
      title: titles.get(r.document_id) || "Knowledge document",
      text: r.chunk_text,
      score: 0.5,
      method: "keyword" as const,
    }))
    .slice(0, limit);
}

function rankDemoKnowledge(query: string, limit: number): KnowledgeHit[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  return DEMO_KNOWLEDGE.map((entry, index) => {
    const haystack = `${entry.title} ${entry.text}`.toLowerCase();
    const score = words.reduce((s, w) => s + (haystack.includes(w) ? 1 : 0), 0);
    return {
      documentId: `demo-${index}`,
      title: entry.title,
      text: entry.text,
      score: score / Math.max(words.length, 1),
      method: "demo" as const,
    };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((hit) => ({ ...hit, score: Math.max(hit.score, 0.2) }));
}
