import { Buffer } from "node:buffer";
import { db } from "./db";
import { configuredProviders, generateWithFailover, type StudyFile } from "./ai-providers";
import { ensurePublicQuotaUser, quotaSnapshot, reserveAIRequest, type ProviderId } from "./usage";

const MAX_REQUEST_BYTES = 16 * 1024 * 1024 + 64 * 1024;
const MAX_PROMPT_LENGTH = 12000;
const ALLOWED_ORIGINS = new Set([
  "https://sakaluosstudent.vercel.app",
  "https://localhost",
]);

const tasks: Record<string, string> = {
  tutor: "Teach the student clearly at their level. Show a step-by-step explanation, then give one short example.",
  explain: "Explain the supplied study material step by step in clear student-friendly language. Define unfamiliar terms and use a short example.",
  summarize: "Create concise revision notes from the supplied study material. Include a short overview, key ideas, important terms, and formulas if present.",
  questions: "Create practice questions based on the supplied study material. Include a mix of question styles when useful, then provide a clearly separated answer key with explanations.",
  notes: "Answer the student's question using the supplied notes as the primary source. Say when the answer is not in the notes, and label any supplementary explanation.",
  doubt: "Solve the student's doubt with a clear step-by-step explanation. Check calculations and include a quick way to verify the result.",
};

function hasAIUsageDatabase() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NODE_ENV !== "production");
}

function corsHeaders(request: Request) {
  const origin = request.headers.get("origin");
  const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Vary": "Origin",
  };
}

function json(data: unknown, status: number, cors: Record<string, string>) {
  return Response.json(data, {
    status,
    headers: {
      ...cors,
      "Cache-Control": "no-store",
    },
  });
}

async function getAIStatus(cors: Record<string, string>) {
  if (!hasAIUsageDatabase()) {
    return json({ error: "Public AI needs a persistent usage database. Configure DATABASE_URL to enable it." }, 503, cors);
  }
  const userId = await ensurePublicQuotaUser();
  return json({ providers: configuredProviders(), quota: await quotaSnapshot(userId) }, 200, cors);
}

async function postAI(request: Request, cors: Record<string, string>) {
  if (!hasAIUsageDatabase()) {
    return json({ error: "Public AI needs a persistent usage database. Configure DATABASE_URL to enable it." }, 503, cors);
  }
  const userId = await ensurePublicQuotaUser();
  if (process.env.AI_DISABLED === "true") {
    return json({ error: "AI is temporarily paused. Your tasks, notes and planner are still available." }, 503, cors);
  }
  let reservationId = "";
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return json({ error: "The request is too large. Use a smaller prompt or file." }, 413, cors);
    }
    const form = await request.formData();
    const feature = String(form.get("feature") ?? "");
    const persona = String(form.get("persona") ?? "").trim().toLowerCase() === "sujo" ? "sujo" : undefined;
    const basePrompt = tasks[feature];
    if (!basePrompt) return json({ error: "Choose an AI study action." }, 400, cors);

    const providers = configuredProviders(persona);
    if (!providers.length) {
      return json({
        error: persona === "sujo"
          ? "Sujo's AI models are not configured. Add GROQ_API_KEY or GITHUB_MODELS_TOKEN."
          : "AI is not configured on this server.",
      }, 503, cors);
    }
    const requestedRaw = persona === "sujo" ? "" : String(form.get("provider") || "");
    const requestedProvider = (requestedRaw && providers.some((item) => item.id === requestedRaw)
      ? requestedRaw
      : providers[0].id) as ProviderId;
    const selectedProvider = providers.find((item) => item.id === requestedProvider) || providers[0];

    const prompt = String(form.get("prompt") ?? "").trim();
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return json({ error: "Keep the prompt to 12,000 characters or fewer." }, 400, cors);
    }

    const incoming = form.get("file");
    let file: StudyFile | undefined;
    if (incoming instanceof File && incoming.size > 0) {
      const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(incoming.type)) {
        return json({ error: "Upload a PDF or JPG, PNG, WEBP or GIF image." }, 415, cors);
      }
      if (incoming.size > 15 * 1024 * 1024) {
        return json({ error: "Files must be 15 MB or smaller." }, 413, cors);
      }
      const bytes = Buffer.from(await incoming.arrayBuffer());
      const pdf = incoming.type === "application/pdf" && bytes.subarray(0, 5).toString() === "%PDF-";
      const image = incoming.type === "image/jpeg"
        ? bytes[0] === 0xff && bytes[1] === 0xd8
        : incoming.type === "image/png"
          ? bytes[0] === 0x89 && bytes.subarray(1, 4).toString() === "PNG"
          : incoming.type === "image/webp"
            ? bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
            : incoming.type === "image/gif"
              ? ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString())
              : false;
      if (!pdf && !image) {
        return json({ error: "The file contents don’t match a supported PDF or image." }, 415, cors);
      }
      const safeName = incoming.name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120) || "study-material";
      file = { mimeType: incoming.type, base64: bytes.toString("base64"), name: safeName };
    }
    if (!prompt && !file) {
      return json({ error: "Add a question or upload a study file first." }, 400, cors);
    }

    const reserved = await reserveAIRequest({
      userId,
      feature,
      provider: selectedProvider.id,
      model: selectedProvider.model,
    });
    if (!reserved.ok) return json({ error: reserved.error }, reserved.status, cors);
    reservationId = reserved.requestId;

    let result;
    let activeProviderId: ProviderId = selectedProvider.id;
    let autoSwitched = false;
    try {
      const failover = await generateWithFailover(providers, requestedProvider, basePrompt, prompt, file, persona);
      result = failover.result;
      activeProviderId = failover.providerId;
      autoSwitched = failover.switched;
    } catch (error) {
      await db().query("UPDATE ai_usage SET status='failed' WHERE id=? AND user_id=?", [reservationId, userId]);
      const message = error instanceof Error ? error.message : "";
      if (message === "PROVIDER_NOT_CONFIGURED") {
        return json({ error: "This provider is not configured on the server." }, 503, cors);
      }
      if (message === "PROVIDER_BUSY") {
        return json({ error: "The selected provider is busy. Try again shortly or choose another configured provider." }, 502, cors);
      }
      if (message === "EMPTY_PROVIDER_RESPONSE") {
        return json({ error: "The AI returned no answer. Try a clearer question or a different file." }, 502, cors);
      }
      const aborted = error instanceof Error && error.name === "AbortError";
      return json({
        error: aborted
          ? "This request took too long. Try a smaller file or another provider."
          : "The selected AI provider could not complete this request. Check its server key, model and availability.",
      }, aborted ? 504 : 502, cors);
    }

    await db().query(
      "UPDATE ai_usage SET provider=?,input_tokens=?,output_tokens=?,model=?,status='complete' WHERE id=? AND user_id=?",
      [activeProviderId, result.inputTokens, result.outputTokens, result.model, reservationId, userId],
    );
    void autoSwitched;
    const quota = await quotaSnapshot(userId);
    return json({
      answer: result.answer,
      provider: selectedProvider.id,
      model: result.model,
      remaining: quota.dailyRemaining,
      limit: quota.dailyLimit,
      monthlyRemaining: quota.monthlyRemaining,
      monthlyLimit: quota.monthlyLimit,
    }, 200, cors);
  } catch (error) {
    if (reservationId) {
      await db().query("UPDATE ai_usage SET status='failed' WHERE id=? AND user_id=?", [reservationId, userId]);
    }
    const aborted = error instanceof Error && error.name === "AbortError";
    return json({
      error: aborted
        ? "This request took too long. Try a smaller file."
        : "We couldn’t process that request. Check the file and try again.",
    }, aborted ? 504 : 500, cors);
  }
}

export async function handleAIRequest(request: Request): Promise<Response> {
  const cors = corsHeaders(request);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (request.method === "GET") return getAIStatus(cors);
  if (request.method === "POST") return postAI(request, cors);
  return new Response("Method not allowed.", {
    status: 405,
    headers: { ...cors, Allow: "GET, POST, OPTIONS" },
  });
}
