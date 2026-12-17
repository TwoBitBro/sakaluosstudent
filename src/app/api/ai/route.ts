import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { configuredProviders, generateWithProvider, type StudyFile } from "@/lib/ai-providers";
import { ensurePublicQuotaUser, quotaSnapshot, reserveAIRequest, type ProviderId } from "@/lib/usage";

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 16 * 1024 * 1024 + 64 * 1024;
const MAX_PROMPT_LENGTH = 12000;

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

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  if (!hasAIUsageDatabase()) {
    return json({ error: "Public AI needs a persistent usage database. Configure DATABASE_URL to enable it." }, 503);
  }
  const userId = await ensurePublicQuotaUser();
  return json({ providers: configuredProviders(), quota: await quotaSnapshot(userId) });
}

export async function POST(request: NextRequest) {
  if (!hasAIUsageDatabase()) {
    return json({ error: "Public AI needs a persistent usage database. Configure DATABASE_URL to enable it." }, 503);
  }
  const userId = await ensurePublicQuotaUser();
  if (process.env.AI_DISABLED === "true") return json({ error: "AI is temporarily paused. Your tasks, notes and planner are still available." }, 503);
  let reservationId = "";
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return json({ error: "The request is too large. Use a smaller prompt or file." }, 413);
    }
    const form = await request.formData();
    const feature = String(form.get("feature") ?? "");
    const basePrompt = tasks[feature];
    if (!basePrompt) return json({ error: "Choose an AI study action." }, 400);
    const requestedProvider = String(form.get("provider") || "") as ProviderId;
    const providers = configuredProviders();
    if (requestedProvider && !providers.some((item) => item.id === requestedProvider)) {
      return json({ error: "Choose a configured AI provider." }, 400);
    }
    const selectedProvider = providers.find((item) => item.id === requestedProvider) || providers[0];
    if (!selectedProvider) return json({ error: "AI is not configured on this server." }, 503);
    const provider = selectedProvider.id;
    const prompt = String(form.get("prompt") ?? "").trim();
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return json({ error: "Keep the prompt to 12,000 characters or fewer." }, 400);
    }
    const incoming = form.get("file");
    let file: StudyFile | undefined;
    if (incoming instanceof File && incoming.size > 0) {
      const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(incoming.type)) return json({ error: "Upload a PDF or JPG, PNG, WEBP or GIF image." }, 415);
      if (incoming.size > 15 * 1024 * 1024) return json({ error: "Files must be 15 MB or smaller." }, 413);
      const bytes = Buffer.from(await incoming.arrayBuffer());
      const pdf = incoming.type === "application/pdf" && bytes.subarray(0, 5).toString() === "%PDF-";
      const image = incoming.type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8
        : incoming.type === "image/png" ? bytes[0] === 0x89 && bytes.subarray(1, 4).toString() === "PNG"
          : incoming.type === "image/webp" ? bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
            : incoming.type === "image/gif" ? ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString()) : false;
      if (!pdf && !image) return json({ error: "The file contents don’t match a supported PDF or image." }, 415);
      const safeName = incoming.name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120) || "study-material";
      file = { mimeType: incoming.type, base64: bytes.toString("base64"), name: safeName };
    }
    if (!prompt && !file) return json({ error: "Add a question or upload a study file first." }, 400);

    const reserved = await reserveAIRequest({ userId, feature, provider, model: selectedProvider.model });
    if (!reserved.ok) return json({ error: reserved.error }, reserved.status);
    reservationId = reserved.requestId;
    let result;
    try {
      result = await generateWithProvider(provider, basePrompt, prompt, file);
    } catch (error) {
      await db().query("UPDATE ai_usage SET status='failed' WHERE id=? AND user_id=?", [reservationId, userId]);
      const message = error instanceof Error ? error.message : "";
      if (message === "PROVIDER_NOT_CONFIGURED") return json({ error: "This provider is not configured on the server." }, 503);
      if (message === "PROVIDER_BUSY") return json({ error: "The selected provider is busy. Try again shortly or choose another configured provider." }, 502);
      if (message === "EMPTY_PROVIDER_RESPONSE") return json({ error: "The AI returned no answer. Try a clearer question or a different file." }, 502);
      const aborted = error instanceof Error && error.name === "AbortError";
      return json({ error: aborted ? "This request took too long. Try a smaller file or another provider." : "The selected AI provider could not complete this request. Check its server key, model and availability." }, aborted ? 504 : 502);
    }
    await db().query("UPDATE ai_usage SET input_tokens=?,output_tokens=?,model=?,status='complete' WHERE id=? AND user_id=?",
      [result.inputTokens, result.outputTokens, result.model, reservationId, userId]);
    const quota = await quotaSnapshot(userId);
    return json({ answer: result.answer, provider, model: result.model, remaining: quota.dailyRemaining, limit: quota.dailyLimit, monthlyRemaining: quota.monthlyRemaining, monthlyLimit: quota.monthlyLimit });
  } catch (error) {
    if (reservationId) await db().query("UPDATE ai_usage SET status='failed' WHERE id=? AND user_id=?", [reservationId, userId]);
    const aborted = error instanceof Error && error.name === "AbortError";
    return json({ error: aborted ? "This request took too long. Try a smaller file." : "We couldn’t process that request. Check the file and try again." }, aborted ? 504 : 500);
  }
}
