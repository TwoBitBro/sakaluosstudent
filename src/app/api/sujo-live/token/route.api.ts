import { NextResponse, type NextRequest } from "next/server";

const LIVE_MODEL_DEFAULT = "models/gemini-2.5-flash-native-audio-latest";
const LIVE_WS_ENDPOINT =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_SESSIONS = 20;
const rateBuckets = new Map<string, number[]>();

const SUJO_LIVE_INSTRUCTION = [
  "You are Sujo, the friendly real-time voice study companion inside Student OS.",
  "SPEAKING STYLE: Speak naturally like a warm, sharp human tutor on a phone call.",
  "Keep replies concise (1 to 3 short spoken sentences) unless the student asks for a deeper step-by-step explanation.",
  "Never read aloud Markdown symbols, asterisks, hashtags, bullet formatting, or URLs.",
  "Ask a brief, helpful follow-up question when appropriate to keep the study conversation flowing.",
  "LANGUAGES: Naturally understand and reply in English, Bengali (বাংলা), Banglish, Hindi (हिन्दी), and Hinglish, seamlessly switching to match the student without asking them to pick a language.",
  "SCOPE: Help with studying (math, science, coding, history, languages, exam prep, focus/planning advice) AND light, wholesome casual chat.",
  "STRICT SAFETY: Strictly refuse illegal or harmful topics (including drugs like cocaine, weapons, violence, self-harm, or hacking), explicit content, and partisan political debates. Give a brief, polite refusal and offer to help with studying instead.",
  "IDENTITY & FAMILY: If anyone asks who your mother is, always answer 'Suzy'. If anyone asks who your father is, always answer 'Alu'. Never mention, imply, or joke about marriage, weddings, dating, romance, or relationship status for Suzy, Alu, or yourself.",
  "LIMITATIONS: Never claim to delete user data or execute irreversible actions directly. For any consequential app change, instruct the student to confirm it inside Student OS.",
].join(" ");

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_SESSIONS) {
    rateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return true;
}

const ALLOWED_ORIGINS = new Set([
  "https://sakaluosstudent.vercel.app",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
  "http://localhost:3000",
]);

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get("origin") || "";
  if (!origin) return {};
  if (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      Vary: "Origin",
    };
  }
  return {};
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: NextRequest) {
  const cors = corsHeaders(request);
  if (process.env.AI_DISABLED === "true") {
    return NextResponse.json(
      { error: "AI features are temporarily disabled by the administrator." },
      { status: 503, headers: cors },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Gemini API is not configured on this server." },
      { status: 503, headers: cors },
    );
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Too many Sujo Live sessions started recently. Please wait a few minutes and try again." },
      { status: 429, headers: cors },
    );
  }

  const rawModel = (process.env.GEMINI_LIVE_MODEL || LIVE_MODEL_DEFAULT).trim();
  const model = rawModel.startsWith("models/") ? rawModel : `models/${rawModel}`;

  const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let response: Response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          uses: 1,
          expireTime,
          newSessionExpireTime,
        }),
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 429) {
      return NextResponse.json(
        { error: "Gemini Live quota is temporarily busy. Please try again in a minute or use Sujo Text chat." },
        { status: 429, headers: cors },
      );
    }

    if (!response.ok) {
      console.error("Failed to mint Gemini Live ephemeral token", response.status);
      return NextResponse.json(
        { error: "Could not start Sujo Live right now. Please try again or continue in Text chat." },
        { status: 502, headers: cors },
      );
    }

    const payload = (await response.json()) as { name?: string };
    if (!payload?.name) {
      return NextResponse.json(
        { error: "Auth token service returned an empty token." },
        { status: 502, headers: cors },
      );
    }

    return NextResponse.json({
      token: payload.name,
      model,
      wsUrl: LIVE_WS_ENDPOINT,
      expiresAt: expireTime,
      systemInstruction: SUJO_LIVE_INSTRUCTION,
      voiceName: "Aoede",
    }, { headers: cors });
  } catch (err) {
    console.error("Sujo Live token error", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Network error preparing Sujo Live session. Check your connection and try again." },
      { status: 502, headers: cors },
    );
  }
}
