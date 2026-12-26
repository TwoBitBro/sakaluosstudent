import { NextResponse, type NextRequest } from "next/server";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB cap (~5+ minutes opus)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

const ALLOWED_MIME_PREFIXES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/aac",
];

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return true;
}

function isAllowedAudioMime(mime: string): boolean {
  const lower = (mime || "").toLowerCase().split(";")[0].trim();
  return ALLOWED_MIME_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`));
}

function buildLanguageHint(lang: string): string {
  const clean = (lang || "auto").toLowerCase();
  if (clean.startsWith("bn")) {
    return "The speaker is using Bengali (বাংলা) or Banglish (Bengali mixed with English technical terms). Preserve Bengali script for Bengali words and keep English technical words in English. Do NOT translate into English.";
  }
  if (clean.startsWith("hi")) {
    return "The speaker is using Hindi (हिन्दी) or Hinglish. Preserve Hindi script or Romanized Hinglish accurately and keep English technical terms in English. Do NOT translate into English.";
  }
  if (clean === "banglish") {
    return "The speaker is using Banglish (Bengali written in Latin/English script mixed with English technical terms). Transcribe phonetically in Latin script without translating to English.";
  }
  if (clean.startsWith("en")) {
    return "The speaker is using English. Transcribe accurately with proper punctuation.";
  }
  return "Auto-detect the spoken language (English, Bengali/বাংলা, Banglish, Hindi/हिन्दी, or Hinglish). Preserve the original language and script. Keep technical terms, names, and numbers exact. Do NOT translate.";
}

async function transcribeWithGroq(
  audioFile: File,
  language: string,
): Promise<{ text: string; provider: string; model: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_NOT_CONFIGURED");
  const model = process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo";

  const form = new FormData();
  form.append("file", audioFile, audioFile.name || "dictation.webm");
  form.append("model", model);
  form.append("response_format", "json");
  form.append("temperature", "0");
  const langCode = language.toLowerCase().slice(0, 2);
  if (["en", "bn", "hi"].includes(langCode)) {
    form.append("language", langCode);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let res: Response;
  try {
    res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw Object.assign(new Error("QUOTA_BUSY"), { status: 429 });
  if (!res.ok) throw Object.assign(new Error("GROQ_FAILED"), { status: res.status });
  const data = (await res.json()) as { text?: string };
  return { text: (data.text || "").trim(), provider: "groq-whisper", model };
}

async function transcribeWithGemini(
  audioBytes: ArrayBuffer,
  mimeType: string,
  language: string,
): Promise<{ text: string; provider: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_NOT_CONFIGURED");
  const model = process.env.GEMINI_DICTATION_MODEL || "gemini-2.5-flash-lite";
  const base64 = Buffer.from(audioBytes).toString("base64");
  const cleanMime = (mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";

  const instruction = [
    "Transcribe this audio recording verbatim into clean text with accurate punctuation.",
    buildLanguageHint(language),
    "Output ONLY the transcribed text — no quotes, no preamble, no explanations, no labels.",
    "If there is only silence or background noise with no speech, return an empty string.",
  ].join(" ");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: cleanMime, data: base64 } },
                { text: instruction },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 2048,
          },
        }),
      },
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw Object.assign(new Error("QUOTA_BUSY"), { status: 429 });
  if (!res.ok) throw Object.assign(new Error("GEMINI_FAILED"), { status: res.status });
  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text || "")
    .join(" ")
    .trim();
  return { text, provider: "gemini-audio", model };
}

export async function POST(request: NextRequest) {
  if (process.env.AI_DISABLED === "true") {
    return NextResponse.json(
      { error: "Voice dictation is temporarily disabled by the administrator." },
      { status: 503 },
    );
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Too many dictation requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart audio upload." }, { status: 400 });
  }

  const audio = form.get("audio");
  const language = String(form.get("language") || "auto");
  if (!(audio instanceof File)) {
    return NextResponse.json({ error: "Missing audio file." }, { status: 400 });
  }
  if (audio.size < 256) {
    return NextResponse.json({ text: "", provider: "none", model: "none" });
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Recording is too large (max 10 MB). Please record a shorter clip." },
      { status: 413 },
    );
  }
  if (audio.type && !isAllowedAudioMime(audio.type)) {
    return NextResponse.json(
      { error: `Unsupported audio format: ${audio.type}` },
      { status: 415 },
    );
  }

  const audioBytes = await audio.arrayBuffer();

  // Provider 1: Groq-hosted Whisper (fastest free tier when GROQ_API_KEY is configured).
  if (process.env.GROQ_API_KEY) {
    try {
      const result = await transcribeWithGroq(audio, language);
      return NextResponse.json(result);
    } catch (err) {
      const status = (err as { status?: number }).status;
      console.error("Groq Whisper dictation failed, falling back:", status || "error");
    }
  }

  // Provider 2: Existing Gemini API key (multilingual audio transcription, zero extra key needed).
  if (process.env.GEMINI_API_KEY) {
    try {
      const result = await transcribeWithGemini(audioBytes, audio.type, language);
      return NextResponse.json(result);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 429) {
        return NextResponse.json(
          { error: "Dictation quota is temporarily busy. Please try again in a moment." },
          { status: 429 },
        );
      }
      console.error("Gemini dictation failed:", status || "error");
      return NextResponse.json(
        { error: "Could not transcribe audio right now. Please try again." },
        { status: 502 },
      );
    }
  }

  return NextResponse.json(
    { error: "No transcription provider is configured on the server." },
    { status: 503 },
  );
}
