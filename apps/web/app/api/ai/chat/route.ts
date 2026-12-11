import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CHAT_MODEL, geminiConfigured, generate, type GeminiContent } from "@/lib/ai/gemini";
import { fallbackAnswer, planFallbackTools } from "@/lib/ai/fallback";
import { systemPrompt } from "@/lib/ai/prompts";
import { retrieveKnowledge } from "@/lib/ai/rag";
import { resolveScope, serviceDb, type AiSurface } from "@/lib/ai/scope";
import { runTool, toolLabel, toolsFor, type ToolOutcome } from "@/lib/ai/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  message?: string;
  surface?: AiSurface;
  conversationId?: string | null;
  organizationId?: string | null;
  propertyId?: string | null;
};

const SURFACES: AiSurface[] = ["owner", "tenant", "marketplace"];

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const message = String(body.message || "").trim().slice(0, 2000);
  const surface = SURFACES.includes(body.surface as AiSurface) ? (body.surface as AiSurface) : "owner";
  if (!message) return NextResponse.json({ error: "Message is required" }, { status: 400 });

  const scope = await resolveScope(req, {
    surface,
    bodyOrgId: body.organizationId,
    bodyPropertyId: body.propertyId,
  });
  const db = serviceDb();

  const hits = await retrieveKnowledge(db, scope, message, surface === "marketplace" ? 3 : 5);
  const toolDefs = toolsFor(scope);
  const executed: { name: string; outcome: ToolOutcome }[] = [];

  let conversationId = body.conversationId || null;
  let history: GeminiContent[] = [];
  if (db && scope.mode === "live" && scope.userId) {
    conversationId = await ensureConversation(db, scope, conversationId, message);
    history = await loadHistory(db, conversationId);
    await db.from("ai_messages").insert({
      conversation_id: conversationId,
      role: "user",
      content: message,
    });
  }

  let reply: string | null = null;
  let usedModel = "rules";
  let fallbackSources: string[] = [];

  if (geminiConfigured()) {
    try {
      const contents: GeminiContent[] = [
        ...history,
        { role: "user", parts: [{ text: message }] },
      ];
      const system = systemPrompt(scope, hits);

      for (let turn = 0; turn < 4 && !reply; turn++) {
        const result = await generate({ system, contents, tools: toolDefs });
        if (!result.calls.length) {
          reply = result.text;
          usedModel = CHAT_MODEL;
          break;
        }

        contents.push({
          role: "model",
          parts: result.calls.map((c) => ({
            functionCall: { name: c.name, args: c.args },
            ...(c.signature ? { thoughtSignature: c.signature } : {}),
          })),
        });

        const responses = [] as { name: string; response: Record<string, unknown> }[];
        for (const call of result.calls.slice(0, 5)) {
          const outcome = await runTool(call.name, call.args, {
            db,
            scope,
            conversationId,
          });
          executed.push({ name: call.name, outcome });
          responses.push({
            name: call.name,
            response: sanitize({ ok: outcome.ok, data: outcome.data, error: outcome.error }),
          });
        }
        contents.push({
          role: "user",
          parts: responses.map((r) => ({ functionResponse: r })),
        });
      }
    } catch {
      reply = null;
    }
  }

  if (!reply) {
    const planned = planFallbackTools(scope, message);
    for (const name of planned) {
      if (executed.some((r) => r.name === name)) continue;
      const outcome = await runTool(name, {}, { db, scope, conversationId });
      executed.push({ name, outcome });
    }
    const fallback = fallbackAnswer({
      scope,
      message,
      runs: executed.map((r) => ({
        name: r.name,
        ok: r.outcome.ok,
        data: r.outcome.data,
        summary: r.outcome.summary,
      })),
      hits,
    });
    reply = fallback.reply;
    fallbackSources = fallback.sources;
    usedModel = "rules";
  }

  if (db && scope.mode === "live" && scope.userId && conversationId) {
    await db.from("ai_messages").insert({
      conversation_id: conversationId,
      role: "assistant",
      content: reply,
      metadata: { tools: executed.map((r) => r.name), sources: hits.map((h) => h.title), model: usedModel },
    });
    await db.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
  }

  return NextResponse.json({
    reply,
    mode: scope.mode,
    model: usedModel,
    conversationId,
    tools: executed.map(({ name, outcome }) => ({ name, label: toolLabel(name), ok: outcome.ok })),
    sources: [...new Map(
      hits
        .filter((h) => usedModel !== "rules" || fallbackSources.includes(h.title))
        .map((h) => [h.title, { title: h.title, method: h.method }])
    ).values()].slice(0, 4),
    scope: {
      surface,
      organizationId: scope.organizationId,
      propertyId: scope.propertyId,
      role: scope.role,
    },
  });
}

function sanitize(value: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(JSON.stringify(value ?? {}));
    return typeof parsed === "object" && parsed !== null ? parsed : { value: parsed };
  } catch {
    return { error: "unserializable" };
  }
}

async function ensureConversation(
  db: SupabaseClient,
  scope: { userId: string | null; organizationId: string | null; propertyId: string | null; surface: AiSurface },
  conversationId: string | null,
  message: string
): Promise<string> {
  if (conversationId) {
    const { data } = await db
      .from("ai_conversations")
      .select("id, user_id, organization_id")
      .eq("id", conversationId)
      .maybeSingle();
    if (data && data.user_id === scope.userId && (data.organization_id || null) === (scope.organizationId || null)) {
      return conversationId;
    }
  }
  const { data } = await db
    .from("ai_conversations")
    .insert({
      organization_id: scope.organizationId,
      property_id: scope.propertyId,
      user_id: scope.userId,
      surface: scope.surface,
      title: message.slice(0, 60),
    })
    .select("id")
    .single();
  return data?.id || conversationId || "";
}

async function loadHistory(db: SupabaseClient, conversationId: string): Promise<GeminiContent[]> {
  if (!conversationId) return [];
  const { data } = await db
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(8);
  return (data || [])
    .reverse()
    .filter((m: { role: string; content: string }) => (m.role === "user" || m.role === "assistant") && m.content)
    .map((m: { role: string; content: string }) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: m.content }],
    }));
}
