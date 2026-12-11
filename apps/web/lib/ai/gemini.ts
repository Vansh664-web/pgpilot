const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const CHAT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
export const EMBED_DIMS = 768;

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export type GeminiPart =
  | { text: string }
  | { functionCall: { name: string; args: Record<string, unknown> }; thoughtSignature?: string }
  | { functionResponse: { name: string; response: Record<string, unknown> } };

export type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };

export type GeminiTool = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

async function call(path: string, body: unknown): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not configured");
  const res = await fetch(`${BASE}/${path}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (data as { error?: { message?: string } })?.error?.message || `Gemini ${res.status}`;
    throw new Error(message);
  }
  return data;
}

/** One grounded chat turn, optionally with function calling. */
export async function generate(args: {
  system: string;
  contents: GeminiContent[];
  tools?: GeminiTool[];
  temperature?: number;
  maxTokens?: number;
}): Promise<{
  text: string | null;
  calls: { name: string; args: Record<string, unknown>; signature?: string }[];
}> {
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: args.system }] },
    contents: args.contents,
    generationConfig: {
      temperature: args.temperature ?? 0.2,
      maxOutputTokens: args.maxTokens ?? 900,
    },
  };
  if (args.tools?.length) {
    body.tools = [{ functionDeclarations: args.tools }];
  }

  const data = (await call(`${CHAT_MODEL}:generateContent`, body)) as {
    candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  };
  const parts = data.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => ("text" in p ? p.text : "")).join("").trim() || null;
  const calls = parts
    .filter(
      (p): p is { functionCall: { name: string; args: Record<string, unknown> }; thoughtSignature?: string } =>
        "functionCall" in p
    )
    .map((p) => ({
      name: p.functionCall.name,
      args: p.functionCall.args || {},
      signature: p.thoughtSignature,
    }));
  return { text, calls };
}

/** Batched embeddings for indexing. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const data = (await call(`${EMBED_MODEL}:batchEmbedContents`, {
    requests: texts.map((text) => ({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text: text.slice(0, 8000) }] },
      outputDimensionality: EMBED_DIMS,
    })),
  })) as { embeddings?: { values: number[] }[] };
  return (data.embeddings || []).map((e) => e.values);
}

export async function embedQuery(text: string): Promise<number[] | null> {
  try {
    const [vector] = await embedTexts([text]);
    return vector?.length ? vector : null;
  } catch {
    return null;
  }
}
